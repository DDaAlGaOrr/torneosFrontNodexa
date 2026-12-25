import { NgFor, NgIf } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { BracketRound } from '../../../../core/api/brackets.api';
import { PublicTournamentDetail } from '../../../../core/api/public.api';
import { BracketTreeComponent } from '../../../../shared/components/bracket-tree/bracket-tree.component';
import { TeamBadgeComponent } from '../../../components/team-badge.component';

/** Llaves: el cuadro de eliminatoria y cómo quedaron los grupos */
@Component({
  standalone: true,
  selector: 'app-bracket-section',
  imports: [NgIf, NgFor, BracketTreeComponent, TeamBadgeComponent],
  template: `
    <div class="pub-head">
      <div>
        <h2>Fase final</h2>
        <p>El cuadro avanza solo con cada resultado. Toca un partido para ver su detalle.</p>
      </div>
    </div>

    <div class="pub-card pub-empty" *ngIf="!rounds.length">
      La eliminatoria se publicará al terminar {{ hasGroups ? 'la fase de grupos' : 'la fase anterior' }}.
    </div>
    <div class="pub-card bracket" *ngIf="rounds.length">
      <app-bracket-tree [rounds]="rounds" [clickable]="true" (matchClick)="matchSelect.emit($event.id)" />
    </div>

    <section class="pub-section" *ngIf="hasGroups">
      <div class="pub-head">
        <div>
          <h2>Grupos</h2>
          <p>Equipos de cada grupo y sus puntos.</p>
        </div>
      </div>
      <div class="groups">
        <div class="pub-panel" *ngFor="let g of detail.standings">
          <div class="pub-panel__head">
            <span>{{ g.group_name || 'Sin grupo' }}</span>
            <small>{{ g.standings.length }} equipos</small>
          </div>
          <ul class="teams">
            <li *ngFor="let s of g.standings">
              <button type="button" (click)="teamSelect.emit(s.team_id)">
                <app-team-badge [name]="s.team_name" [short]="s.short_name" [color]="s.primary_color" [logo]="s.logo_url" [size]="24" />
                <span class="teams__name">{{ s.team_name }}</span>
                <span class="teams__pts">{{ s.Puntos }} pts</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['../../../public.scss'],
  styles: [
    `
      .bracket { padding: 16px; overflow-x: auto; }
      .groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
      .teams { list-style: none; margin: 0; padding: 4px 0; }
      .teams button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 16px; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
      .teams button:hover { background: var(--surface-2); }
      .teams__name { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .teams__pts { font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
      :host-context(.dark) .bracket ::ng-deep app-bracket-tree {
        --bt-line: #31415f; --bt-card: #152036; --bt-border: #22304a; --bt-text: #e6ebf3; --bt-muted: #93a0b5;
        --bt-win: rgba(22, 163, 74, 0.18); --bt-meta-bg: #111a2c; --bt-tbd-bg: #22304a;
        --bt-champion-bg: linear-gradient(180deg, rgba(245, 179, 1, 0.16), #152036); --bt-champion-border: rgba(245, 179, 1, 0.45);
      }
      .bracket ::ng-deep app-bracket-tree { --bt-accent: var(--accent); }
    `,
  ],
})
export class BracketSectionComponent {
  @Input({ required: true }) detail!: PublicTournamentDetail;
  @Input() rounds: BracketRound[] = [];
  @Output() matchSelect = new EventEmitter<number>();
  @Output() teamSelect = new EventEmitter<number>();

  get hasGroups(): boolean {
    return this.detail.standings.filter((g) => g.group_id !== null).length > 0;
  }
}
