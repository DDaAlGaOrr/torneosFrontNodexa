import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, OnChanges, computed, inject, numberAttribute, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, filter } from 'rxjs';
import { BracketRound } from '../../../core/api/brackets.api';
import { PublicApi, PublicMatch, PublicStats, PublicTournamentDetail } from '../../../core/api/public.api';
import { TIEBREAKER_LABELS } from '../../../core/api/tournaments.api';
import { BracketTreeComponent } from '../../../shared/components/bracket-tree/bracket-tree.component';
import { MatchCardComponent } from '../../components/match-card.component';
import { ShareButtonComponent } from '../../components/share-button.component';
import { TeamBadgeComponent } from '../../components/team-badge.component';
import { PUBLIC_TOURNAMENT_STATUS, longDayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

type Tab = 'tabla' | 'partidos' | 'llaves' | 'estadisticas';
type StatTab = 'goleadores' | 'asistencias' | 'porteros' | 'equipos' | 'fairplay';

interface RoundGroup {
  key: string;
  name: string;
  type: 'group' | 'bracket';
  matches: PublicMatch[];
}

/** /:slug/torneo/:tournamentId — todo el torneo para aficionados */
@Component({
  standalone: true,
  selector: 'app-public-tournament',
  imports: [CommonModule, RouterLink, MatchCardComponent, TeamBadgeComponent, ShareButtonComponent, BracketTreeComponent],
  templateUrl: './public-tournament.component.html',
  styleUrls: ['../../public.scss', './public-tournament.component.scss'],
})
export class PublicTournamentComponent implements OnChanges {
  @Input({ transform: numberAttribute }) tournamentId!: number;
  /** ?tab= (para compartir el enlace directo a una pestaña) */
  @Input() tab: Tab | undefined;

  private readonly api = inject(PublicApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  detail = signal<PublicTournamentDetail | null>(null);
  matches = signal<PublicMatch[] | null>(null);
  bracket = signal<BracketRound[] | null>(null);
  stats = signal<PublicStats | null>(null);
  error = signal('');
  active = signal<Tab>('tabla');
  statTab = signal<StatTab>('goleadores');
  /** Jornada elegida en "Partidos" */
  roundKey = signal<string | null>(null);

  readonly statusLabel = PUBLIC_TOURNAMENT_STATUS;
  readonly longDay = longDayLabel;

  hasBracket = computed(() => this.detail()?.tournament.format !== 'league');
  /** Equipos que pasan por grupo (se resaltan en la tabla) */
  qualifiers = computed(() => (this.detail()?.tournament.format === 'groups_knockout' ? 2 : 0));

  rounds = computed<RoundGroup[]>(() => {
    const map = new Map<string, RoundGroup>();
    for (const m of this.matches() ?? []) {
      const key = String(m.round_id);
      if (!map.has(key)) map.set(key, { key, name: m.round_name, type: m.round_type, matches: [] });
      map.get(key)!.matches.push(m);
    }
    return Array.from(map.values());
  });

  /** Jornada visible: la elegida o la primera con partidos por jugar */
  currentRound = computed(() => {
    const list = this.rounds();
    const chosen = list.find((r) => r.key === this.roundKey());
    if (chosen) return chosen;
    return list.find((r) => r.matches.some((m) => m.status !== 'finished' && m.status !== 'cancelled')) ?? list[list.length - 1] ?? null;
  });

  /** Partidos de la jornada agrupados por día */
  roundDays = computed(() => {
    const r = this.currentRound();
    if (!r) return [];
    const days = new Map<string, PublicMatch[]>();
    for (const m of r.matches) {
      const key = m.scheduled_local?.slice(0, 10) ?? 'pendiente';
      if (!days.has(key)) days.set(key, []);
      days.get(key)!.push(m);
    }
    return Array.from(days.entries()).map(([day, list]) => ({ day, label: day === 'pendiente' ? 'Por programar' : this.longDay(`${day} 00:00`), list }));
  });

  tiebreakText = computed(() => (this.detail()?.rules.tiebreakers ?? []).map((t) => TIEBREAKER_LABELS[t]).join(', '));

  constructor() {
    // Avisos en vivo de este torneo: se recarga lo que se está viendo
    this.league.changes$
      .pipe(
        filter((c) => !c.tournament_id || c.tournament_id === this.tournamentId),
        debounceTime(800),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.refresh());
  }

  ngOnChanges(): void {
    const tab = this.tab && ['tabla', 'partidos', 'llaves', 'estadisticas'].includes(this.tab) ? this.tab : 'tabla';
    if (this.detail()?.tournament.id !== this.tournamentId) {
      this.detail.set(null);
      this.matches.set(null);
      this.bracket.set(null);
      this.stats.set(null);
      this.roundKey.set(null);
      this.loadDetail();
    }
    this.active.set(tab);
    this.loadTab(tab);
  }

  private loadDetail(): void {
    this.api.tournament(this.slug(), this.tournamentId).subscribe({
      next: (res) => {
        this.detail.set(res.data);
        this.error.set('');
        this.league.setTitle(res.data.tournament.name);
      },
      error: () => this.error.set('No encontramos este torneo.'),
    });
  }

  private loadTab(tab: Tab, force = false): void {
    const slug = this.slug();
    if (tab === 'partidos' && (force || !this.matches())) {
      this.api.matches(slug, this.tournamentId).subscribe({ next: (res) => this.matches.set(res.data) });
    }
    if (tab === 'llaves' && (force || !this.bracket())) {
      this.api.bracket(slug, this.tournamentId).subscribe({ next: (res) => this.bracket.set(res.data) });
    }
    if (tab === 'estadisticas' && (force || !this.stats())) {
      this.api.stats(slug, this.tournamentId).subscribe({ next: (res) => this.stats.set(res.data) });
    }
  }

  private refresh(): void {
    this.loadDetail();
    // Lo ya cargado de otras pestañas se descarta para que se pida de nuevo al abrirlas
    const tab = this.active();
    if (tab !== 'partidos') this.matches.set(null);
    if (tab !== 'llaves') this.bracket.set(null);
    if (tab !== 'estadisticas') this.stats.set(null);
    this.loadTab(tab, true);
  }

  select(tab: Tab): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'tabla' ? null : tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  progress(): number {
    const t = this.detail()?.tournament;
    return t && t.matches_total ? Math.round((t.matches_finished / t.matches_total) * 100) : 0;
  }
}
