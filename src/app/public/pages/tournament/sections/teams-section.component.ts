import { NgFor, NgIf } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PublicTournamentDetail } from '../../../../core/api/public.api';
import { TeamBadgeComponent } from '../../../components/team-badge.component';
import { TeamEntry, teamEntries } from '../tournament-data';

/** Equipos participantes, agrupados por grupo, con buscador */
@Component({
  standalone: true,
  selector: 'app-teams-section',
  imports: [NgIf, NgFor, FormsModule, TeamBadgeComponent],
  template: `
    <div class="pub-head">
      <div>
        <h2>Equipos participantes</h2>
        <p>{{ total() }} equipos · Toca uno para ver su calendario y resultados.</p>
      </div>
      <label class="filter">
        <i class="pi pi-search"></i>
        <input [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Filtrar por nombre…" aria-label="Filtrar equipos" />
      </label>
    </div>

    <div class="pub-card pub-empty" *ngIf="!blocks().length">No hay equipos con ese nombre.</div>

    <section class="block" *ngFor="let b of blocks()">
      <div class="block__head" *ngIf="blocks().length > 1 || b.name">
        <h3>{{ b.name || 'Equipos' }}</h3>
        <small>{{ b.teams.length }} equipo{{ b.teams.length === 1 ? '' : 's' }}</small>
      </div>
      <div class="cards">
        <button type="button" class="card pub-card" *ngFor="let t of b.teams" (click)="teamSelect.emit(t.team_id)">
          <app-team-badge [name]="t.team_name" [short]="t.short_name" [color]="t.primary_color" [logo]="t.logo_url" [size]="40" />
          <span class="card__text">
            <strong>{{ t.team_name }}</strong>
            <small>{{ t.position }}.º{{ t.group_name ? ' · ' + t.group_name : '' }} · {{ t.Puntos }} pts</small>
          </span>
        </button>
      </div>
    </section>
  `,
  styleUrls: ['../../../public.scss'],
  styles: [
    `
      .filter { display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; min-width: min(280px, 100%); border-radius: 10px; background: var(--surface); border: 1px solid var(--line); }
      .filter input { flex: 1; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 14px; }
      .filter .pi { color: var(--muted); }
      .block { margin-bottom: 22px; }
      .block__head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px; }
      .block__head h3 { margin: 0; font-size: 16px; font-weight: 800; }
      .block__head small { color: var(--muted); font-size: 12.5px; }
      .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
      .card { display: flex; align-items: center; gap: 12px; padding: 14px; color: var(--text); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.15s, transform 0.15s; }
      .card:hover { border-color: var(--accent); transform: translateY(-1px); }
      .card__text { display: flex; flex-direction: column; min-width: 0; }
      .card__text strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .card__text small { color: var(--muted); font-size: 12.5px; }
    `,
  ],
})
export class TeamsSectionComponent implements OnChanges {
  @Input({ required: true }) detail!: PublicTournamentDetail;
  @Output() teamSelect = new EventEmitter<number>();

  query = signal('');
  private entries = signal<TeamEntry[]>([]);

  total = computed(() => this.entries().length);
  blocks = computed(() => {
    const q = this.query().trim().toLowerCase();
    const map = new Map<string, TeamEntry[]>();
    for (const e of this.entries()) {
      if (q && !e.team_name.toLowerCase().includes(q) && !(e.short_name ?? '').toLowerCase().includes(q)) continue;
      const key = e.group_name ?? '';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return Array.from(map.entries()).map(([name, teams]) => ({ name, teams: teams.sort((a, b) => a.team_name.localeCompare(b.team_name)) }));
  });

  ngOnChanges(): void {
    this.entries.set(this.detail ? teamEntries(this.detail) : []);
  }
}
