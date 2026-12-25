import { NgIf } from '@angular/common';
import { Component, Input, inject, signal } from '@angular/core';

// Un solo detector de ancho para todas las filas (se actualiza al girar el teléfono o cambiar el tamaño)
const narrowQuery = typeof window !== 'undefined' ? window.matchMedia('(max-width: 600px)') : null;
const narrowScreen = signal(!!narrowQuery?.matches);
narrowQuery?.addEventListener('change', (e) => narrowScreen.set(e.matches));
import { PublicMatch } from '../../core/api/public.api';
import { dayLabel, timeLabel } from '../public-format';
import { PublicLeagueService } from '../public-league.service';
import { TeamBadgeComponent } from './team-badge.component';

/**
 * Partido en una fila: estatus u hora, jornada, local – marcador – visitante y cancha.
 * Al tocarla se abre el detalle del partido (goles y tarjetas).
 */
@Component({
  standalone: true,
  selector: 'app-match-row',
  imports: [NgIf, TeamBadgeComponent],
  template: `
    <!-- Compacta (listas angostas): equipos uno sobre otro con su marcador -->
    <button *ngIf="compact || narrow(); else wide" type="button" class="mini" [class.row--live]="m.status === 'in_progress'" [class.row--off]="off" (click)="open()"
      [attr.aria-label]="'Ver detalle: ' + (m.home_team || 'Por definir') + ' contra ' + (m.away_team || 'Por definir')">
      <span class="row__status">
        <ng-container *ngIf="m.status === 'in_progress'"><span class="dot"></span>EN VIVO</ng-container>
        <ng-container *ngIf="m.status === 'finished'">FINAL</ng-container>
        <ng-container *ngIf="m.status === 'postponed'">SUSP.</ng-container>
        <ng-container *ngIf="m.status === 'cancelled'">CANC.</ng-container>
        <ng-container *ngIf="m.status === 'scheduled'">{{ time || 'Por def.' }}</ng-container>
      </span>
      <span class="mini__teams">
        <span class="mini__team" [class.win]="winner('home')" [class.lose]="loser('home')">
          <app-team-badge [name]="m.home_team" [short]="m.home_short" [color]="m.home_color" [logo]="m.home_logo" [size]="22" />
          <span class="row__name">{{ m.home_team || 'Por definir' }}</span>
          <b *ngIf="played">{{ m.score_home }}</b>
        </span>
        <span class="mini__team" [class.win]="winner('away')" [class.lose]="loser('away')">
          <app-team-badge [name]="m.away_team" [short]="m.away_short" [color]="m.away_color" [logo]="m.away_logo" [size]="22" />
          <span class="row__name">{{ m.away_team || 'Por definir' }}</span>
          <b *ngIf="played">{{ m.score_away }}</b>
        </span>
        <small class="mini__meta">
          <ng-container *ngIf="showTournament">{{ m.tournament_name }} · </ng-container>{{ m.round_name }}<ng-container *ngIf="m.group_name"> · {{ m.group_name }}</ng-container>
          <ng-container *ngIf="showDate"> · {{ day }}</ng-container>
          <ng-container *ngIf="m.penalties_home !== null"> · Penales {{ m.penalties_home }}-{{ m.penalties_away }}</ng-container>
        </small>
      </span>
    </button>

    <ng-template #wide>
    <button type="button" class="row" [class.row--live]="m.status === 'in_progress'" [class.row--off]="off" (click)="open()"
      [attr.aria-label]="'Ver detalle: ' + (m.home_team || 'Por definir') + ' contra ' + (m.away_team || 'Por definir')">
      <span class="row__status">
        <ng-container *ngIf="m.status === 'in_progress'"><span class="dot"></span>EN VIVO</ng-container>
        <ng-container *ngIf="m.status === 'finished'">FINAL</ng-container>
        <ng-container *ngIf="m.status === 'postponed'">SUSP.</ng-container>
        <ng-container *ngIf="m.status === 'cancelled'">CANC.</ng-container>
        <ng-container *ngIf="m.status === 'scheduled'">{{ time || 'Por def.' }}</ng-container>
      </span>
      <span class="row__round">
        <ng-container *ngIf="showTournament">{{ m.tournament_name }}<br /></ng-container>
        {{ m.round_name }}<ng-container *ngIf="m.group_name"> · {{ m.group_name }}</ng-container>
        <ng-container *ngIf="showDate"><br />{{ day }}</ng-container>
      </span>
      <span class="row__team row__team--home" [class.win]="winner('home')" [class.lose]="loser('home')">
        <span class="row__name">{{ m.home_team || 'Por definir' }}</span>
        <app-team-badge [name]="m.home_team" [short]="m.home_short" [color]="m.home_color" [logo]="m.home_logo" [size]="26" />
      </span>
      <span class="row__score" [class.row__score--vs]="!played">
        <span *ngIf="played; else vs">{{ m.score_home }}<i>-</i>{{ m.score_away }}</span>
        <ng-template #vs>vs</ng-template>
        <small *ngIf="m.penalties_home !== null">({{ m.penalties_home }}-{{ m.penalties_away }} pen.)</small>
      </span>
      <span class="row__team row__team--away" [class.win]="winner('away')" [class.lose]="loser('away')">
        <app-team-badge [name]="m.away_team" [short]="m.away_short" [color]="m.away_color" [logo]="m.away_logo" [size]="26" />
        <span class="row__name">{{ m.away_team || 'Por definir' }}</span>
      </span>
      <span class="row__field">{{ m.field_name || '' }}</span>
    </button>
    </ng-template>
  `,
  styles: [
    `
      :host { display: block; }
      .row {
        display: grid; grid-template-columns: 74px 120px minmax(0, 1fr) 92px minmax(0, 1fr) 150px; align-items: center; gap: 10px;
        width: 100%; min-height: 56px; padding: 8px 16px; border: 0; border-bottom: 1px solid var(--line); background: var(--surface);
        color: var(--text); font: inherit; text-align: left; cursor: pointer;
      }
      :host:last-child .row, :host:last-child .mini { border-bottom: 0; }
      .mini { display: grid; grid-template-columns: 62px minmax(0, 1fr); align-items: start; gap: 10px; width: 100%; padding: 12px 16px;
        border: 0; border-bottom: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
      .mini:hover { background: var(--surface-2); }
      .mini .row__status { padding-top: 3px; }
      .mini__teams { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .mini__team { display: flex; align-items: center; gap: 8px; min-width: 0; font-weight: 600; }
      .mini__team b { margin-left: auto; font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
      .mini__team.win { font-weight: 800; }
      .mini__team.lose { color: var(--muted); }
      .mini__meta { color: var(--muted); font-size: 12px; }
      .row:hover { background: var(--surface-2); }
      .row--off { opacity: 0.55; }
      .row__status { font-size: 12px; font-weight: 800; letter-spacing: 0.04em; color: var(--accent-text); font-variant-numeric: tabular-nums; }
      .row--live .row__status { color: var(--live); }
      .row__status .dot { display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; background: var(--live); animation: blink 1.2s infinite; vertical-align: 1px; }
      @keyframes blink { 50% { opacity: 0.25; } }
      .row__round { font-size: 12.5px; color: var(--muted); line-height: 1.35; }
      .row__team { display: flex; align-items: center; gap: 10px; min-width: 0; font-weight: 600; }
      .row__team--home { justify-content: flex-end; text-align: right; }
      .row__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .row__team.win { font-weight: 800; }
      .row__team.lose { color: var(--muted); }
      .row__score { display: flex; flex-direction: column; align-items: center; font-size: 19px; font-weight: 800; color: var(--accent-text); font-variant-numeric: tabular-nums; }
      .row--live .row__score { color: var(--live); }
      .row__score i { font-style: normal; margin: 0 7px; color: var(--muted); font-weight: 600; }
      .row__score small { font-size: 11px; font-weight: 600; color: var(--muted); }
      .row__score--vs { font-size: 13px; font-weight: 600; color: var(--muted); }
      .row__field { font-size: 12.5px; color: var(--muted); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      @media (max-width: 860px) {
        .row { grid-template-columns: 62px minmax(0, 1fr) 70px minmax(0, 1fr); padding: 10px 12px; }
        .row__round, .row__field { display: none; }
        .row__team { gap: 6px; font-size: 14px; }
      }
      @media (max-width: 420px) {
        .row { grid-template-columns: 54px minmax(0, 1fr) 58px minmax(0, 1fr); gap: 6px; }
        .row__team app-team-badge { display: none; }
        .row__score { font-size: 17px; }
      }
    `,
  ],
})
export class MatchRowComponent {
  @Input({ required: true }) match!: PublicMatch;
  /** Mostrar el torneo (portada de la liga, ficha de equipo) */
  @Input() showTournament = false;
  /** Mostrar el día bajo la jornada (cuando la lista no va agrupada por día) */
  @Input() showDate = false;
  /** Versión compacta para listas angostas (portada, ficha de equipo) */
  @Input() compact = false;

  private readonly league = inject(PublicLeagueService);
  /** En celular siempre se usa la versión compacta */
  readonly narrow = narrowScreen;

  get m(): PublicMatch {
    return this.match;
  }
  get played(): boolean {
    return this.m.status === 'finished' || this.m.status === 'in_progress';
  }
  get off(): boolean {
    return this.m.status === 'cancelled' || this.m.status === 'postponed';
  }
  get time(): string {
    return timeLabel(this.m.scheduled_local);
  }
  get day(): string {
    return dayLabel(this.m.scheduled_local);
  }
  winner(side: 'home' | 'away'): boolean {
    const id = side === 'home' ? this.m.home_team_id : this.m.away_team_id;
    return this.m.status === 'finished' && !!id && this.m.winner_team_id === id;
  }
  loser(side: 'home' | 'away'): boolean {
    return this.m.status === 'finished' && !!this.m.winner_team_id && !this.winner(side);
  }
  open(): void {
    this.league.showMatch(this.m.tournament_id, this.m.id);
  }
}
