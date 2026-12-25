import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { PublicTournament } from '../../core/api/public.api';
import { MatchModalComponent } from '../components/match-modal.component';
import { ShareButtonComponent } from '../components/share-button.component';
import { contrastText } from '../public-format';
import { PublicLeagueService, TOURNAMENT_TABS, TournamentTab } from '../public-league.service';

const FORMAT_LABEL: Record<PublicTournament['format'], string> = {
  bracket: 'Eliminación directa',
  groups_knockout: 'Grupos + eliminatoria',
  league: 'Liga · todos contra todos',
  mixed: 'Formato mixto',
};

/**
 * Marco del sitio público: barra azul marino con las secciones del torneo, encabezado con el torneo
 * activo y su selector, pie con los datos de la liga y la ventana de detalle de partido.
 */
@Component({
  standalone: true,
  selector: 'app-public-layout',
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, ShareButtonComponent, MatchModalComponent],
  templateUrl: './public-layout.component.html',
  styleUrls: ['../public.scss', './public-layout.component.scss'],
})
export class PublicLayoutComponent implements OnChanges {
  /** Dirección pública de la liga (/:slug) */
  @Input() slug = '';

  readonly league = inject(PublicLeagueService);
  private readonly router = inject(Router);

  readonly tabs = TOURNAMENT_TABS;
  menuOpen = signal(false);
  searchOpen = signal(false);
  query = '';
  loadError = signal(false);

  info = computed(() => this.league.home()?.league ?? null);
  tournaments = computed(() => this.league.home()?.tournaments ?? []);
  current = this.league.menuTournament;
  brandText = computed(() => contrastText(this.info()?.primary_color));
  /** El encabezado grande va en la portada y en las páginas del torneo */
  showHero = computed(() => this.league.section() === 'home' || this.league.section() === 'tournament');
  inTournament = computed(() => this.league.section() === 'tournament' && !!this.current());
  year = new Date().getFullYear();

  heroEyebrow = computed(() => {
    const t = this.current();
    if (!this.inTournament() || !t) return 'Sitio oficial';
    return [FORMAT_LABEL[t.format], t.category_name, t.start_date?.slice(0, 4)].filter(Boolean).join(' · ');
  });
  heroDescription = computed(() => {
    const t = this.current();
    if (!this.inTournament() || !t) return this.info()?.about || 'Resultados, tablas, calendario y estadísticas de todos nuestros torneos, en vivo.';
    if (t.description) return t.description;
    return {
      groups_knockout: `${t.teams_count} equipos en fase de grupos; los mejores de cada grupo pasan a la eliminatoria.`,
      league: `${t.teams_count} equipos, todos contra todos. Gana quien sume más puntos.`,
      bracket: `${t.teams_count} equipos en eliminación directa: quien gana avanza.`,
      mixed: `${t.teams_count} equipos inscritos.`,
    }[t.format];
  });
  heroMeta = computed(() => {
    const t = this.current();
    if (!this.inTournament() || !t) {
      const list = this.tournaments();
      const live = list.reduce((n, x) => n + x.matches_live, 0);
      return [`${list.length} torneo${list.length === 1 ? '' : 's'}`, live ? `${live} partido${live === 1 ? '' : 's'} en vivo` : null].filter(Boolean).join(' · ');
    }
    return [t.sport_name, `${t.teams_count} equipos`, `${t.matches_total} partidos`, `${t.matches_finished} jugados`].join(' · ');
  });

  private lastPath = '';

  constructor() {
    // Al cambiar de página se cierran el menú y la búsqueda y se vuelve arriba (no al cambiar de pestaña)
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      this.menuOpen.set(false);
      this.searchOpen.set(false);
      const path = (e as NavigationEnd).urlAfterRedirects.split('?')[0];
      if (path !== this.lastPath) window.scrollTo({ top: 0 });
      this.lastPath = path;
    });
  }

  ngOnChanges(): void {
    const slug = (this.slug || '').toLowerCase();
    this.loadError.set(false);
    this.league.load(slug).subscribe({
      next: () => this.league.setTitle(),
      error: () => this.loadError.set(true),
    });
  }

  tabLink(): unknown[] {
    const t = this.current();
    return t ? ['/', this.league.slug(), 'torneo', t.id] : ['/', this.league.slug()];
  }

  tabActive(key: TournamentTab): boolean {
    return this.inTournament() && this.league.tab() === key;
  }

  /** Cambiar de torneo en el selector conserva la pestaña */
  chooseTournament(id: number | null): void {
    if (!id) return;
    const tab = this.inTournament() ? this.league.tab() : 'partidos';
    this.router.navigate(['/', this.league.slug(), 'torneo', id], { queryParams: { tab: tab === 'partidos' ? null : tab } });
  }

  search(): void {
    const q = this.query.trim();
    if (q.length < 2) return;
    this.router.navigate(['/', this.league.slug(), 'buscar'], { queryParams: { q } });
    this.query = '';
  }
}
