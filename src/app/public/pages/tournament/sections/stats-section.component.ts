import { NgFor, NgIf } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicMatch, PublicStats } from '../../../../core/api/public.api';
import { TeamStatRow } from '../../../../core/api/stats.api';
import { TeamBadgeComponent } from '../../../components/team-badge.component';

type StatTab = 'equipos' | 'goleadores' | 'asistencias' | 'porteros' | 'fairplay';

/** Estadísticas del torneo: resumen arriba y tablas por categoría */
@Component({
  standalone: true,
  selector: 'app-stats-section',
  imports: [NgIf, NgFor, RouterLink, TeamBadgeComponent],
  template: `
    <div class="pub-head">
      <div>
        <h2>Estadísticas</h2>
        <p>Calculadas con todos los partidos jugados y en juego.</p>
      </div>
    </div>

    <div class="pub-kpis">
      <div class="pub-kpi">
        <small>Goles del torneo</small>
        <strong>{{ totalGoals() }}</strong>
        <span>en {{ played() }} partido{{ played() === 1 ? '' : 's' }} jugado{{ played() === 1 ? '' : 's' }}</span>
      </div>
      <div class="pub-kpi">
        <small>Equipo más goleador</small>
        <div class="pub-kpi__row" *ngIf="topAttack() as t; else dash">
          <app-team-badge [name]="t.team_name" [color]="t.primary_color" [size]="28" />
          <b>{{ t.team_name }}</b><em>{{ t.GF }}</em>
        </div>
      </div>
      <div class="pub-kpi">
        <small>Menos goles recibidos</small>
        <div class="pub-kpi__row" *ngIf="bestDefense() as t; else dash">
          <app-team-badge [name]="t.team_name" [color]="t.primary_color" [size]="28" />
          <b>{{ t.team_name }}</b><em>{{ t.GC }}</em>
        </div>
      </div>
      <div class="pub-kpi">
        <small>Máximo goleador</small>
        <div class="pub-kpi__row" *ngIf="stats.scorers[0] as p; else dash">
          <b>{{ p.player_name }}<br /><span>{{ p.team_name }}</span></b><em>{{ p.goals }}</em>
        </div>
      </div>
      <ng-template #dash><div class="pub-kpi__row"><b class="muted">Aún sin datos</b></div></ng-template>
    </div>

    <div class="pub-chips" role="tablist">
      <button type="button" role="tab" [class.active]="tab() === 'equipos'" (click)="tab.set('equipos')">Equipos</button>
      <button type="button" role="tab" [class.active]="tab() === 'goleadores'" (click)="tab.set('goleadores')">Goleadores</button>
      <button type="button" role="tab" [class.active]="tab() === 'asistencias'" (click)="tab.set('asistencias')">Asistencias</button>
      <button type="button" role="tab" [class.active]="tab() === 'porteros'" (click)="tab.set('porteros')">Porteros</button>
      <button type="button" role="tab" [class.active]="tab() === 'fairplay'" (click)="tab.set('fairplay')">Fair play</button>
    </div>

    <div class="pub-card pub-table-wrap">
      <!-- Equipos -->
      <table class="pub-table" *ngIf="tab() === 'equipos'">
        <thead><tr><th>Pos.</th><th class="left">Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th class="hide-sm">GF</th><th class="hide-sm">GC</th><th>DG</th><th class="hide-sm">🟨</th><th class="hide-sm">🟥</th></tr></thead>
        <tbody>
          <tr *ngFor="let t of teamRanking(); let i = index">
            <td class="muted">{{ i + 1 }}</td>
            <td class="left"><button type="button" class="pub-team-cell link" (click)="teamSelect.emit(t.team_id)">
              <app-team-badge [name]="t.team_name" [color]="t.primary_color" [size]="24" /><span>{{ t.team_name }}</span></button></td>
            <td>{{ t.PJ }}</td><td>{{ t.PG }}</td><td>{{ t.PE }}</td><td>{{ t.PP }}</td>
            <td class="hide-sm">{{ t.GF }}</td><td class="hide-sm">{{ t.GC }}</td><td class="strong">{{ t.DG > 0 ? '+' + t.DG : t.DG }}</td>
            <td class="hide-sm">{{ t.yellow_cards }}</td><td class="hide-sm">{{ t.red_cards }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Goleadores / Asistencias -->
      <table class="pub-table" *ngIf="tab() === 'goleadores' || tab() === 'asistencias'">
        <thead><tr><th>Pos.</th><th class="left">Jugador</th><th class="left hide-sm">Equipo</th>
          <th>{{ tab() === 'goleadores' ? 'Goles' : 'Asist.' }}</th><th>{{ tab() === 'goleadores' ? 'Asist.' : 'Goles' }}</th></tr></thead>
        <tbody>
          <tr *ngFor="let p of (tab() === 'goleadores' ? stats.scorers : stats.assists); let i = index">
            <td class="muted">{{ i + 1 }}</td>
            <td class="left"><a [routerLink]="['/', slug, 'jugador', p.player_id]">{{ p.player_name }}</a>
              <span class="muted num" *ngIf="p.jersey_number">#{{ p.jersey_number }}</span></td>
            <td class="left hide-sm"><button type="button" class="link" (click)="teamSelect.emit(p.team_id)">{{ p.team_name }}</button></td>
            <td class="strong big">{{ tab() === 'goleadores' ? p.goals : p.assists }}</td>
            <td>{{ tab() === 'goleadores' ? p.assists : p.goals }}</td>
          </tr>
          <tr *ngIf="!(tab() === 'goleadores' ? stats.scorers : stats.assists).length"><td colspan="5" class="pub-empty">Todavía no hay datos.</td></tr>
        </tbody>
      </table>

      <!-- Porteros -->
      <table class="pub-table" *ngIf="tab() === 'porteros'">
        <thead><tr><th class="left">Portero</th><th class="left hide-sm">Equipo</th><th>PJ</th><th>GC</th><th>Prom.</th><th>En cero</th></tr></thead>
        <tbody>
          <tr *ngFor="let k of stats.goalkeepers">
            <td class="left"><a [routerLink]="['/', slug, 'jugador', k.player_id]">{{ k.player_name }}</a></td>
            <td class="left hide-sm"><button type="button" class="link" (click)="teamSelect.emit(k.team_id)">{{ k.team_name }}</button></td>
            <td>{{ k.PJ }}</td><td>{{ k.goals_against }}</td><td>{{ k.goals_against_avg ?? '—' }}</td><td class="strong">{{ k.clean_sheets }}</td>
          </tr>
          <tr *ngIf="!stats.goalkeepers.length"><td colspan="6" class="pub-empty">Todavía no hay datos.</td></tr>
        </tbody>
      </table>

      <!-- Fair play -->
      <table class="pub-table" *ngIf="tab() === 'fairplay'">
        <thead><tr><th class="left">Jugador</th><th class="left hide-sm">Equipo</th><th>🟨</th><th>🟥</th><th>Puntos</th></tr></thead>
        <tbody>
          <tr *ngFor="let p of stats.fair_play">
            <td class="left"><a [routerLink]="['/', slug, 'jugador', p.player_id]">{{ p.player_name }}</a></td>
            <td class="left hide-sm"><button type="button" class="link" (click)="teamSelect.emit(p.team_id)">{{ p.team_name }}</button></td>
            <td>{{ p.yellow_cards }}</td><td>{{ p.red_cards }}</td><td class="strong">{{ p.penalty_points }}</td>
          </tr>
          <tr *ngIf="!stats.fair_play.length"><td colspan="5" class="pub-empty">Sin tarjetas por ahora.</td></tr>
        </tbody>
      </table>
    </div>
  `,
  styleUrls: ['../../../public.scss'],
  styles: [
    `
      .num { margin-left: 6px; font-size: 12.5px; }
      .big { font-size: 16px; color: var(--accent-text); }
      .pub-kpi__row b span { font-weight: 500; font-size: 12.5px; color: var(--muted); }
      @media (max-width: 640px) { .hide-sm { display: none; } }
    `,
  ],
})
export class StatsSectionComponent implements OnChanges {
  @Input({ required: true }) stats!: PublicStats;
  @Input() matches: PublicMatch[] = [];
  @Input() slug = '';
  @Output() teamSelect = new EventEmitter<number>();

  tab = signal<StatTab>('equipos');
  private teams = signal<TeamStatRow[]>([]);
  played = signal(0);

  totalGoals = computed(() => this.teams().reduce((n, t) => n + t.GF, 0));
  topAttack = computed(() => [...this.teams()].filter((t) => t.PJ).sort((a, b) => b.GF - a.GF || b.DG - a.DG)[0] ?? null);
  bestDefense = computed(() => [...this.teams()].filter((t) => t.PJ).sort((a, b) => a.GC - b.GC || b.PJ - a.PJ)[0] ?? null);
  teamRanking = computed(() => [...this.teams()].sort((a, b) => b.PG - a.PG || b.DG - a.DG || b.GF - a.GF || a.team_name.localeCompare(b.team_name)));

  ngOnChanges(): void {
    this.teams.set(this.stats?.teams ?? []);
    this.played.set((this.matches ?? []).filter((m) => m.status === 'finished').length);
  }
}
