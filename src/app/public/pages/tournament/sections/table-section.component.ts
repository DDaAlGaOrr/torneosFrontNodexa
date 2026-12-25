import { NgFor, NgIf } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, computed, signal } from '@angular/core';
import { PublicMatch, PublicTournamentDetail } from '../../../../core/api/public.api';
import { TIEBREAKER_LABELS } from '../../../../core/api/tournaments.api';
import { TeamBadgeComponent } from '../../../components/team-badge.component';
import { FORM_LETTER, FORM_TITLE, FormResult, teamForm } from '../tournament-data';

/** Tabla de posiciones por grupo, con zona de clasificación y los últimos resultados */
@Component({
  standalone: true,
  selector: 'app-table-section',
  imports: [NgIf, NgFor, TeamBadgeComponent],
  template: `
    <div class="pub-head">
      <div>
        <h2>{{ groups().length > 1 ? 'Fase de grupos' : 'Tabla de posiciones' }}</h2>
        <p>Se actualiza sola con cada resultado.</p>
      </div>
      <div class="pub-seg" role="tablist">
        <button type="button" role="tab" [class.active]="view() === 'full'" (click)="view.set('full')">Completa</button>
        <button type="button" role="tab" [class.active]="view() === 'rules'" (click)="view.set('rules')">Criterios</button>
      </div>
    </div>

    <div class="pub-chips" *ngIf="groups().length > 1 && view() === 'full'" aria-label="Grupos">
      <button type="button" [class.active]="group() === null" (click)="group.set(null)">Todos los grupos</button>
      <button type="button" *ngFor="let g of groups()" [class.active]="group() === g.key" (click)="group.set(g.key)">{{ g.name }}</button>
    </div>

    <!-- ── Criterios de la tabla ── -->
    <div class="pub-card rules" *ngIf="view() === 'rules'">
      <div class="rules__block">
        <h3>Puntos por partido</h3>
        <div class="rules__points">
          <span><b>{{ detail.rules.points.win }}</b> victoria</span>
          <span><b>{{ detail.rules.points.draw }}</b> empate</span>
          <span><b>{{ detail.rules.points.loss }}</b> derrota</span>
        </div>
      </div>
      <div class="rules__block">
        <h3>Si hay empate en puntos</h3>
        <ol>
          <li *ngFor="let t of tiebreakers()">{{ t }}</li>
          <li>Nombre del equipo (orden alfabético)</li>
        </ol>
      </div>
      <div class="rules__block" *ngIf="qualifiers">
        <h3>Clasificación</h3>
        <p>Los {{ qualifiers }} primeros de cada grupo pasan a la eliminatoria.</p>
      </div>
    </div>

    <!-- ── Grupos ── -->
    <div class="groups" *ngIf="view() === 'full'">
      <section class="pub-panel" *ngFor="let g of visibleGroups()">
        <div class="pub-panel__head">
          <span>{{ g.name }}</span>
          <small *ngIf="qualifiers">Pasan {{ qualifiers }}</small>
        </div>
        <div class="pub-table-wrap">
          <table class="pub-table">
            <thead>
              <tr>
                <th>#</th><th class="left">Equipo</th><th>PJ</th><th class="hide-xs">G</th><th class="hide-xs">E</th><th class="hide-xs">P</th>
                <th class="hide-sm">GF</th><th class="hide-sm">GC</th><th>DG</th><th>Pts</th><th class="hide-sm">Últimos</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let s of g.rows" [class.zone]="qualifiers && s.position <= qualifiers">
                <td class="pos">{{ s.position }}</td>
                <td class="left">
                  <button type="button" class="pub-team-cell link" (click)="teamSelect.emit(s.team_id)">
                    <app-team-badge [name]="s.team_name" [short]="s.short_name" [color]="s.primary_color" [logo]="s.logo_url" [size]="26" />
                    <span>{{ s.team_name }}</span>
                  </button>
                </td>
                <td>{{ s.PJ }}</td>
                <td class="hide-xs">{{ s.PG }}</td><td class="hide-xs">{{ s.PE }}</td><td class="hide-xs">{{ s.PP }}</td>
                <td class="hide-sm">{{ s.GF }}</td><td class="hide-sm">{{ s.GC }}</td>
                <td>{{ s.DG > 0 ? '+' + s.DG : s.DG }}</td>
                <td class="strong pts">{{ s.Puntos }}</td>
                <td class="hide-sm">
                  <span class="pub-form" *ngIf="formOf(s.team_id).length; else noForm">
                    <span *ngFor="let f of formOf(s.team_id)" [class]="f" [title]="title(f)">{{ letter(f) }}</span>
                  </span>
                  <ng-template #noForm><span class="muted">—</span></ng-template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styleUrls: ['../../../public.scss'],
  styles: [
    `
      .groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr)); gap: 16px; }
      .pos { width: 36px; font-weight: 700; color: var(--muted); }
      .zone .pos { color: var(--accent-text); box-shadow: inset 4px 0 0 var(--accent); }
      .pts { font-size: 15px; }
      .rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; padding: 20px; }
      .rules h3 { margin: 0 0 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
      .rules ol { margin: 0; padding-left: 20px; line-height: 1.8; }
      .rules p { margin: 0; }
      .rules__points { display: flex; gap: 10px; flex-wrap: wrap; }
      .rules__points span { padding: 8px 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--line); }
      .rules__points b { font-size: 18px; color: var(--accent-text); margin-right: 4px; }
      @media (max-width: 640px) { .hide-sm { display: none; } }
      @media (max-width: 440px) { .hide-xs { display: none; } .pub-team-cell { min-width: 0; } }
    `,
  ],
})
export class TableSectionComponent implements OnChanges {
  @Input({ required: true }) detail!: PublicTournamentDetail;
  @Input() matches: PublicMatch[] = [];
  @Output() teamSelect = new EventEmitter<number>();

  view = signal<'full' | 'rules'>('full');
  group = signal<string | null>(null);
  private data = signal<PublicTournamentDetail | null>(null);
  private form = signal(new Map<number, FormResult[]>());

  /** Los que pasan por grupo (solo en grupos + eliminatoria) */
  get qualifiers(): number {
    return this.detail?.tournament.format === 'groups_knockout' ? 2 : 0;
  }

  groups = computed(() =>
    (this.data()?.standings ?? []).map((g, i) => ({ key: String(g.group_id ?? i), name: g.group_name || 'Tabla general', rows: g.standings })),
  );
  visibleGroups = computed(() => (this.group() ? this.groups().filter((g) => g.key === this.group()) : this.groups()));
  tiebreakers = computed(() => (this.data()?.rules.tiebreakers ?? []).map((t) => TIEBREAKER_LABELS[t]));

  ngOnChanges(): void {
    this.data.set(this.detail);
    const map = new Map<number, FormResult[]>();
    for (const g of this.detail?.standings ?? []) for (const s of g.standings) map.set(s.team_id, teamForm(s.team_id, this.matches ?? []));
    this.form.set(map);
  }

  formOf(teamId: number): FormResult[] {
    return this.form().get(teamId) ?? [];
  }
  letter(f: FormResult): string {
    return FORM_LETTER[f];
  }
  title(f: FormResult): string {
    return FORM_TITLE[f];
  }
}
