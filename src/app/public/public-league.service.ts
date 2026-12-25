import { Injectable, NgZone, OnDestroy, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { Observable, Subject, filter, map, tap } from 'rxjs';
import { PublicApi, PublicHome, PublicTournament } from '../core/api/public.api';

export type PublicSection = 'home' | 'tournament' | 'team' | 'player' | 'news' | 'search';
export type TournamentTab = 'partidos' | 'tabla' | 'llaves' | 'estadisticas' | 'equipos';
export const TOURNAMENT_TABS: { key: TournamentTab; label: string }[] = [
  { key: 'partidos', label: 'Partidos' },
  { key: 'tabla', label: 'Tabla' },
  { key: 'llaves', label: 'Llaves' },
  { key: 'estadisticas', label: 'Estadísticas' },
  { key: 'equipos', label: 'Equipos' },
];

export interface PublicChange {
  kind: string;
  tournament_id?: number;
  match_id?: number;
}

const THEME_KEY = 'pub-theme';

/**
 * Estado del sitio público de una liga: la liga actual (por su dirección), el tema claro/oscuro
 * y los avisos en vivo (Server-Sent Events, sin sesión) para que las páginas se actualicen solas.
 */
@Injectable({ providedIn: 'root' })
export class PublicLeagueService implements OnDestroy {
  private readonly api = inject(PublicApi);
  private readonly title = inject(Title);
  private readonly zone = inject(NgZone);

  readonly slug = signal('');
  readonly home = signal<PublicHome | null>(null);
  readonly notFound = signal(false);
  readonly dark = signal(this.initialTheme());
  /** 'live' cuando el canal en vivo está conectado */
  readonly liveStatus = signal<'off' | 'connecting' | 'live'>('off');

  /** Qué página se está viendo (define el encabezado y el menú) */
  readonly section = signal<PublicSection>('home');
  /** Pestaña de la página del torneo */
  readonly tab = signal<TournamentTab>('partidos');
  /** Torneo elegido: el que se ve, o el último visitado */
  readonly currentTournamentId = signal<number | null>(null);
  /** Torneo del menú: el elegido o, si no hay, el primero en juego */
  readonly menuTournament = computed<PublicTournament | null>(() => {
    const list = this.home()?.tournaments ?? [];
    return list.find((t) => t.id === this.currentTournamentId()) ?? list.find((t) => t.status !== 'finished') ?? list[0] ?? null;
  });
  /** Partido abierto en la ventana de detalle (la pinta el marco del sitio) */
  readonly openMatch = signal<{ tournamentId: number; matchId: number } | null>(null);

  private readonly changes = new Subject<PublicChange>();
  readonly changes$ = this.changes.asObservable();
  private source?: EventSource;

  constructor() {
    // La sección, el torneo y la pestaña salen de la dirección: así el menú y el encabezado
    // se actualizan al navegar, antes de que se pinte la página
    const router = inject(Router);
    this.readUrl(router.url);
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => this.readUrl((e as NavigationEnd).urlAfterRedirects));
  }

  /** /:slug[/torneo/:id?tab=…|/equipo/:id|/jugador/:id|/noticias…|/buscar] */
  private readUrl(url: string): void {
    const [path, query = ''] = url.split('?');
    const parts = path.split('/').filter(Boolean);
    const page = parts[1] ?? '';
    const sections: Record<string, PublicSection> = { torneo: 'tournament', equipo: 'team', jugador: 'player', noticias: 'news', buscar: 'search' };
    this.section.set(sections[page] ?? 'home');
    if (page === 'torneo' && Number(parts[2])) {
      this.currentTournamentId.set(Number(parts[2]));
      const tab = new URLSearchParams(query).get('tab');
      this.tab.set((TOURNAMENT_TABS.find((t) => t.key === tab)?.key ?? 'partidos') as TournamentTab);
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  /** Carga (o recarga) la portada de la liga; la usan el encabezado y la página de inicio */
  load(slug: string): Observable<PublicHome> {
    if (slug !== this.slug()) {
      this.slug.set(slug);
      this.home.set(null);
      this.notFound.set(false);
      this.connect(slug);
    }
    return this.api.home(slug).pipe(
      map((res) => res.data),
      tap({
        next: (data) => this.home.set(data),
        error: () => this.notFound.set(true),
      }),
    );
  }

  showMatch(tournamentId: number, matchId: number): void {
    this.openMatch.set({ tournamentId, matchId });
  }

  /** Título de la pestaña: "Página · Liga" */
  setTitle(page?: string): void {
    const league = this.home()?.league.name ?? 'Torneos';
    this.title.setTitle(page ? `${page} · ${league}` : league);
  }

  toggleTheme(): void {
    this.dark.update((v) => !v);
    try {
      localStorage.setItem(THEME_KEY, this.dark() ? 'dark' : 'light');
    } catch {
      /* sin almacenamiento: solo dura la visita */
    }
  }

  private initialTheme(): boolean {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved) return saved === 'dark';
    } catch {
      /* sin almacenamiento */
    }
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }

  private connect(slug: string): void {
    this.disconnect();
    if (typeof EventSource === 'undefined') return;
    this.liveStatus.set('connecting');
    const source = new EventSource(this.api.streamUrl(slug));
    this.source = source;
    source.addEventListener('hello', () => this.zone.run(() => this.liveStatus.set('live')));
    source.addEventListener('change', (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data) as PublicChange;
        this.zone.run(() => this.changes.next(data));
      } catch {
        /* aviso mal formado: se ignora */
      }
    });
    // EventSource reintenta solo; mientras tanto se marca como desconectado
    source.onerror = () => this.zone.run(() => this.liveStatus.set('connecting'));
  }

  private disconnect(): void {
    this.source?.close();
    this.source = undefined;
    this.liveStatus.set('off');
  }
}
