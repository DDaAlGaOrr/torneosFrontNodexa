import { NgIf } from '@angular/common';
import { Component, DestroyRef, Input, OnChanges, inject, numberAttribute, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { debounceTime, filter } from 'rxjs';
import { BracketRound } from '../../../core/api/brackets.api';
import { PublicApi, PublicMatch, PublicStats, PublicTournamentDetail } from '../../../core/api/public.api';
import { PublicLeagueService, TOURNAMENT_TABS, TournamentTab } from '../../public-league.service';
import { BracketSectionComponent } from './sections/bracket-section.component';
import { MatchesSectionComponent } from './sections/matches-section.component';
import { StatsSectionComponent } from './sections/stats-section.component';
import { TableSectionComponent } from './sections/table-section.component';
import { TeamsSectionComponent } from './sections/teams-section.component';
import { TeamModalComponent } from './team-modal.component';

/**
 * /:slug/torneo/:tournamentId?tab= — el portal del torneo. El menú y el encabezado (torneo activo y
 * selector) los pinta el marco; aquí va la sección elegida y la ficha rápida de equipo.
 */
@Component({
  standalone: true,
  selector: 'app-public-tournament',
  imports: [
    NgIf, RouterLink, MatchesSectionComponent, TableSectionComponent, BracketSectionComponent, StatsSectionComponent,
    TeamsSectionComponent, TeamModalComponent,
  ],
  template: `
    <div class="pub-wrap">
      <div class="pub-card pub-empty" *ngIf="error()">{{ error() }} <a [routerLink]="['/', slug()]">Volver al inicio</a></div>

      <ng-container *ngIf="detail() as d">
        <app-matches-section *ngIf="active() === 'partidos'" [matches]="matches() ?? []" />

        <app-table-section *ngIf="active() === 'tabla'" [detail]="d" [matches]="matches() ?? []" (teamSelect)="teamId.set($event)" />

        <ng-container *ngIf="active() === 'llaves'">
          <app-bracket-section *ngIf="bracket() as b; else loading" [detail]="d" [rounds]="b"
            (matchSelect)="league.showMatch(d.tournament.id, $event)" (teamSelect)="teamId.set($event)" />
        </ng-container>

        <ng-container *ngIf="active() === 'estadisticas'">
          <app-stats-section *ngIf="stats() as s; else loading" [stats]="s" [matches]="matches() ?? []" [slug]="slug()"
            (teamSelect)="teamId.set($event)" />
        </ng-container>

        <app-teams-section *ngIf="active() === 'equipos'" [detail]="d" (teamSelect)="teamId.set($event)" />

        <app-team-modal *ngIf="teamId() as id" [teamId]="id" [detail]="d" [matches]="matches() ?? []"
          [tournamentName]="d.tournament.name" (close)="teamId.set(null)" />
      </ng-container>

      <ng-template #loading><div class="pub-skeleton"></div></ng-template>
      <div class="pub-skeleton" *ngIf="!detail() && !error()"></div>
    </div>
  `,
  styleUrls: ['../../public.scss'],
})
export class PublicTournamentComponent implements OnChanges {
  @Input({ transform: numberAttribute }) tournamentId!: number;
  /** ?tab= (enlace directo a una sección) */
  @Input() tab: string | undefined;

  private readonly api = inject(PublicApi);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  detail = signal<PublicTournamentDetail | null>(null);
  matches = signal<PublicMatch[] | null>(null);
  bracket = signal<BracketRound[] | null>(null);
  stats = signal<PublicStats | null>(null);
  error = signal('');
  active = signal<TournamentTab>('partidos');
  /** Equipo abierto en la ficha rápida */
  teamId = signal<number | null>(null);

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
    const tab = (TOURNAMENT_TABS.find((t) => t.key === this.tab)?.key ?? 'partidos') as TournamentTab;
    if (this.detail()?.tournament.id !== this.tournamentId) {
      this.detail.set(null);
      this.matches.set(null);
      this.bracket.set(null);
      this.stats.set(null);
      this.teamId.set(null);
      this.error.set('');
      this.loadBase();
    }
    this.active.set(tab);
    this.loadTab(tab);
  }

  /** La tabla y los partidos se usan en casi todas las secciones (forma, fichas, resumen) */
  private loadBase(): void {
    const slug = this.slug();
    this.api.tournament(slug, this.tournamentId).subscribe({
      next: (res) => {
        this.detail.set(res.data);
        this.league.setTitle(res.data.tournament.name);
      },
      error: () => this.error.set('No encontramos este torneo.'),
    });
    this.api.matches(slug, this.tournamentId).subscribe({ next: (res) => this.matches.set(res.data) });
  }

  private loadTab(tab: TournamentTab, force = false): void {
    const slug = this.slug();
    if (tab === 'llaves' && (force || !this.bracket())) {
      this.api.bracket(slug, this.tournamentId).subscribe({ next: (res) => this.bracket.set(res.data) });
    }
    if (tab === 'estadisticas' && (force || !this.stats())) {
      this.api.stats(slug, this.tournamentId).subscribe({ next: (res) => this.stats.set(res.data) });
    }
  }

  private refresh(): void {
    this.loadBase();
    const tab = this.active();
    // Lo cargado de otras secciones se descarta para pedirlo de nuevo al abrirlas
    if (tab !== 'llaves') this.bracket.set(null);
    if (tab !== 'estadisticas') this.stats.set(null);
    this.loadTab(tab, true);
  }
}
