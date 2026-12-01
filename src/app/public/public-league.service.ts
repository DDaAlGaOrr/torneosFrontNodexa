import { Injectable, NgZone, OnDestroy, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Observable, Subject, map, tap } from 'rxjs';
import { PublicApi, PublicHome } from '../core/api/public.api';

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

  private readonly changes = new Subject<PublicChange>();
  readonly changes$ = this.changes.asObservable();
  private source?: EventSource;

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
