import { NgFor, NgIf } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicMatch, PublicTournamentDetail } from '../../../core/api/public.api';
import { PubModalComponent } from '../../components/modal.component';
import { TeamBadgeComponent } from '../../components/team-badge.component';
import { dayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';
import { FORM_LETTER, FormResult, TeamEntry, resultFor, teamEntries, teamMatches } from './tournament-data';

/** Ficha rápida del equipo dentro del torneo: posición, récord y su calendario con resultados */
@Component({
  standalone: true,
  selector: 'app-team-modal',
  imports: [NgIf, NgFor, RouterLink, PubModalComponent, TeamBadgeComponent],
  template: `
    <app-pub-modal [label]="team()?.team_name ?? 'Equipo'" [width]="640" (close)="close.emit()">
      <div modal-head class="head" *ngIf="team() as t">
        <app-team-badge [name]="t.team_name" [short]="t.short_name" [color]="t.primary_color" [logo]="t.logo_url" [size]="52" />
        <div>
          <h2>{{ t.team_name }}</h2>
          <p>{{ t.group_name || tournamentName }}</p>
        </div>
      </div>

      <ng-container *ngIf="team() as t">
        <div class="stats">
          <div><small>Posición</small><strong>#{{ t.position }}</strong></div>
          <div><small>Jugados</small><strong>{{ t.PJ }}</strong></div>
          <div><small>G-E-P</small><strong>{{ t.PG }}-{{ t.PE }}-{{ t.PP }}</strong></div>
          <div><small>Dif. goles</small><strong>{{ t.DG > 0 ? '+' + t.DG : t.DG }}</strong></div>
          <div><small>Puntos</small><strong class="accent">{{ t.Puntos }}</strong></div>
        </div>

        <section class="schedule">
          <h3>Calendario y resultados</h3>
          <p class="muted" *ngIf="!schedule().length">Todavía no tiene partidos programados.</p>
          <ul>
            <li *ngFor="let m of schedule()">
              <button type="button" (click)="openMatch(m)">
                <span class="schedule__round">{{ m.round_name }}</span>
                <span class="schedule__teams">
                  <span class="home" [class.me]="m.home_team_id === t.team_id">{{ m.home_team || 'Por definir' }}</span>
                  <span class="score" [class.score--vs]="m.status !== 'finished' && m.status !== 'in_progress'">
                    {{ m.status === 'finished' || m.status === 'in_progress' ? m.score_home + ' - ' + m.score_away : 'vs' }}
                  </span>
                  <span class="away" [class.me]="m.away_team_id === t.team_id">{{ m.away_team || 'Por definir' }}</span>
                </span>
                <span class="schedule__end">
                  <span *ngIf="m.status === 'finished'" class="res" [class]="'res ' + result(m)">{{ letter(result(m)) }}</span>
                  <span *ngIf="m.status === 'in_progress'" class="live">EN VIVO</span>
                  <span *ngIf="m.status !== 'finished' && m.status !== 'in_progress'" class="muted">{{ day(m) }}</span>
                </span>
              </button>
            </li>
          </ul>
          <a class="more" [routerLink]="['/', league.slug(), 'equipo', t.team_id]" (click)="close.emit()">
            Ver plantilla y ficha completa <i class="pi pi-arrow-right"></i>
          </a>
        </section>
      </ng-container>
    </app-pub-modal>
  `,
  styles: [
    `
      .head { display: flex; align-items: center; gap: 14px; }
      .head h2 { margin: 0; font-size: 22px; font-weight: 800; }
      .head p { margin: 2px 0 0; color: #b9c8e8; font-size: 13.5px; }
      .stats { display: grid; grid-template-columns: repeat(5, 1fr); border-bottom: 1px solid var(--line); }
      .stats div { padding: 14px 8px; text-align: center; border-right: 1px solid var(--line); }
      .stats div:last-child { border-right: 0; }
      .stats small { display: block; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: var(--muted); }
      .stats strong { display: block; margin-top: 4px; font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
      .stats .accent { color: var(--accent-text); }
      .schedule { padding: 16px 18px 20px; }
      .schedule h3 { margin: 0 0 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
      .schedule ul { list-style: none; margin: 0; padding: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
      .schedule li + li { border-top: 1px solid var(--line); }
      .schedule button { display: grid; grid-template-columns: 96px 1fr 76px; align-items: center; gap: 10px; width: 100%; padding: 10px 14px; border: 0; background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
      .schedule button:hover { background: var(--surface-2); }
      .schedule__round { font-size: 12.5px; color: var(--muted); }
      .schedule__teams { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: center; min-width: 0; font-size: 14px; }
      .schedule__teams .home { text-align: right; }
      .schedule__teams span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .schedule__teams .me { font-weight: 800; }
      .score { padding: 2px 8px; border-radius: 6px; background: var(--hover); font-weight: 800; font-variant-numeric: tabular-nums; }
      .score--vs { background: none; color: var(--muted); font-weight: 600; }
      .schedule__end { text-align: right; font-size: 12.5px; }
      .res { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: #fff; font-weight: 800; font-size: 11px; }
      .res.w { background: var(--win); } .res.d { background: var(--draw); } .res.l { background: var(--loss); }
      .live { color: var(--live); font-weight: 800; }
      .muted { color: var(--muted); }
      .more { display: inline-flex; align-items: center; gap: 6px; margin-top: 14px; color: var(--accent-text); font-weight: 700; text-decoration: none; }
      @media (max-width: 560px) {
        .stats { grid-template-columns: repeat(3, 1fr); }
        .stats div:nth-child(n + 4) { border-top: 1px solid var(--line); }
        .schedule button { grid-template-columns: 1fr 40px; }
        .schedule__round { display: none; }
      }
    `,
  ],
})
export class TeamModalComponent implements OnChanges {
  @Input({ required: true }) teamId!: number;
  @Input({ required: true }) detail!: PublicTournamentDetail;
  @Input() matches: PublicMatch[] = [];
  @Input() tournamentName = '';
  @Output() close = new EventEmitter<void>();

  readonly league = inject(PublicLeagueService);
  team = signal<TeamEntry | null>(null);
  schedule = signal<PublicMatch[]>([]);

  ngOnChanges(): void {
    this.team.set(teamEntries(this.detail).find((t) => t.team_id === this.teamId) ?? null);
    this.schedule.set(teamMatches(this.teamId, this.matches ?? []).filter((m) => m.status !== 'cancelled'));
  }

  result(m: PublicMatch): FormResult {
    return resultFor(this.teamId, m);
  }
  letter(f: FormResult): string {
    return FORM_LETTER[f];
  }
  day(m: PublicMatch): string {
    return dayLabel(m.scheduled_local);
  }
  openMatch(m: PublicMatch): void {
    this.close.emit();
    this.league.showMatch(m.tournament_id, m.id);
  }
}
