import { NgFor, NgIf } from '@angular/common';
import { Component, DestroyRef, EventEmitter, Input, OnChanges, Output, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { debounceTime, filter } from 'rxjs';
import { PublicApi, PublicMatchDetail, PublicMatchEvent } from '../../core/api/public.api';
import { longDayLabel, timeLabel } from '../public-format';
import { PublicLeagueService } from '../public-league.service';
import { PubModalComponent } from './modal.component';
import { TeamBadgeComponent } from './team-badge.component';

const EVENT_ICON: Record<PublicMatchEvent['event_type'], string> = { goal: '⚽', own_goal: '⚽', yellow_card: '🟨', red_card: '🟥' };

/** Detalle de un partido: marcador, sede, goles y tarjetas. Se actualiza solo si el partido está en vivo. */
@Component({
  standalone: true,
  selector: 'app-match-modal',
  imports: [NgIf, NgFor, RouterLink, PubModalComponent, TeamBadgeComponent],
  template: `
    <app-pub-modal label="Detalle del partido" [width]="640" (close)="close.emit()">
      <div modal-head *ngIf="data() as d">
        <div class="eyebrow">{{ d.match.round_name }}<ng-container *ngIf="d.match.group_name"> · {{ d.match.group_name }}</ng-container></div>
        <div class="meta">
          <span><i class="pi pi-calendar"></i> {{ when() }}</span>
          <span *ngIf="d.match.field_name"><i class="pi pi-map-marker"></i>
            <a *ngIf="d.match.maps_url; else plain" [href]="d.match.maps_url" target="_blank" rel="noopener">{{ d.match.field_name }}</a>
            <ng-template #plain>{{ d.match.field_name }}</ng-template>
          </span>
        </div>
      </div>
      <div modal-head *ngIf="!data()"><div class="eyebrow">{{ error() || 'Cargando partido…' }}</div></div>

      <ng-container *ngIf="data() as d">
        <section class="score">
          <a class="team" [routerLink]="d.match.home_team_id ? ['/', slug(), 'equipo', d.match.home_team_id] : null" (click)="close.emit()">
            <app-team-badge [name]="d.match.home_team" [short]="d.match.home_short" [color]="d.match.home_color" [logo]="d.match.home_logo" [size]="52" />
            <strong>{{ d.match.home_team || 'Por definir' }}</strong>
          </a>
          <div class="result">
            <div class="result__nums" *ngIf="played(); else vs">{{ d.match.score_home }}<span>-</span>{{ d.match.score_away }}</div>
            <ng-template #vs><div class="result__vs">vs</div></ng-template>
            <div class="result__status" [class.live]="d.match.status === 'in_progress'">{{ statusText() }}</div>
            <div class="result__pens" *ngIf="d.match.penalties_home !== null">Penales {{ d.match.penalties_home }} – {{ d.match.penalties_away }}</div>
          </div>
          <a class="team" [routerLink]="d.match.away_team_id ? ['/', slug(), 'equipo', d.match.away_team_id] : null" (click)="close.emit()">
            <app-team-badge [name]="d.match.away_team" [short]="d.match.away_short" [color]="d.match.away_color" [logo]="d.match.away_logo" [size]="52" />
            <strong>{{ d.match.away_team || 'Por definir' }}</strong>
          </a>
        </section>

        <section class="events">
          <h3>Goles y tarjetas</h3>
          <p class="events__empty" *ngIf="!d.events.length">{{ played() ? 'Sin goles ni tarjetas registrados.' : 'El partido aún no empieza.' }}</p>
          <ol class="timeline" *ngIf="d.events.length">
            <li *ngFor="let e of d.events" [class.away]="side(e) === 'away'">
              <span class="timeline__min">{{ e.minute !== null ? e.minute + "'" : '' }}</span>
              <span class="timeline__item">
                <span class="timeline__icon">{{ icon(e) }}</span>
                <span>
                  <a *ngIf="e.player_id; else noPlayer" [routerLink]="['/', slug(), 'jugador', e.player_id]" (click)="close.emit()">{{ e.player_name }}</a>
                  <ng-template #noPlayer>{{ e.event_type === 'goal' || e.event_type === 'own_goal' ? 'Gol' : 'Tarjeta' }}</ng-template>
                  <small *ngIf="e.event_type === 'own_goal'"> (autogol)</small>
                  <small *ngIf="e.assist_player_name"> · asist. {{ e.assist_player_name }}</small>
                </span>
              </span>
            </li>
          </ol>
        </section>
      </ng-container>
    </app-pub-modal>
  `,
  styles: [
    `
      .eyebrow { font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #8fb4ff; }
      .meta { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 6px; font-size: 13.5px; color: #dbe5ff; }
      .meta a { color: inherit; }
      .meta .pi { font-size: 12px; margin-right: 4px; }
      .score { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; padding: 24px 20px; border-bottom: 1px solid var(--line); }
      .team { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; color: var(--text); text-decoration: none; }
      .team strong { font-size: 16px; }
      .team:hover strong { color: var(--accent-text); }
      .result { text-align: center; }
      .result__nums { font-size: 44px; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--text); line-height: 1; }
      .result__nums span { margin: 0 14px; color: var(--muted); font-weight: 500; }
      .result__vs { font-size: 20px; font-weight: 700; color: var(--muted); }
      .result__status { margin-top: 8px; font-size: 12px; font-weight: 800; letter-spacing: 0.06em; color: var(--muted); text-transform: uppercase; }
      .result__status.live { color: var(--live); }
      .result__pens { margin-top: 4px; font-size: 13px; color: var(--muted); }
      .events { padding: 18px 20px 22px; }
      .events h3 { margin: 0 0 12px; font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
      .events__empty { margin: 0; color: var(--muted); }
      .timeline { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .timeline li { display: grid; grid-template-columns: 1fr 52px 1fr; align-items: center; }
      .timeline__min { grid-column: 2; grid-row: 1; text-align: center; font-weight: 800; color: var(--accent-text); font-variant-numeric: tabular-nums; }
      .timeline__item { grid-column: 1; grid-row: 1; display: flex; align-items: center; justify-content: flex-end; gap: 8px; text-align: right; padding: 8px 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--line); }
      .timeline li.away .timeline__item { grid-column: 3; justify-content: flex-start; text-align: left; flex-direction: row-reverse; }
      .timeline a { color: var(--text); font-weight: 600; text-decoration: none; }
      .timeline a:hover { color: var(--accent-text); }
      .timeline small { color: var(--muted); }
      @media (max-width: 520px) {
        .score { padding: 18px 12px; }
        .result__nums { font-size: 34px; }
        .timeline li { grid-template-columns: 1fr 40px 1fr; }
      }
    `,
  ],
})
export class MatchModalComponent implements OnChanges {
  @Input({ required: true }) tournamentId!: number;
  @Input({ required: true }) matchId!: number;
  @Output() close = new EventEmitter<void>();

  private readonly api = inject(PublicApi);
  private readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  data = signal<PublicMatchDetail | null>(null);
  error = signal('');

  played = computed(() => ['finished', 'in_progress'].includes(this.data()?.match.status ?? ''));
  when = computed(() => {
    const s = this.data()?.match.scheduled_local;
    if (!s) return 'Fecha por definir';
    const day = longDayLabel(s);
    return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${timeLabel(s)}`;
  });
  statusText = computed(() => {
    const st = this.data()?.match.status;
    return { in_progress: 'En vivo', finished: 'Final', scheduled: 'Programado', postponed: 'Suspendido', cancelled: 'Cancelado' }[st ?? 'scheduled'];
  });

  constructor() {
    // Si cambia este partido (gol, tarjeta, final), se vuelve a pedir
    this.league.changes$
      .pipe(
        filter((c) => c.match_id === this.matchId),
        debounceTime(500),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.load());
  }

  ngOnChanges(): void {
    this.data.set(null);
    this.load();
  }

  private load(): void {
    this.api.match(this.slug(), this.tournamentId, this.matchId).subscribe({
      next: (res) => {
        this.data.set(res.data);
        this.error.set('');
      },
      error: () => this.error.set('No encontramos este partido'),
    });
  }

  side(e: PublicMatchEvent): 'home' | 'away' {
    const m = this.data()!.match;
    // El autogol se anota en el equipo del jugador pero suma al rival: se muestra del lado que anotó
    const team = e.event_type === 'own_goal' ? (e.team_id === m.home_team_id ? m.away_team_id : m.home_team_id) : e.team_id;
    return team === m.home_team_id ? 'home' : 'away';
  }

  icon(e: PublicMatchEvent): string {
    return EVENT_ICON[e.event_type];
  }
}
