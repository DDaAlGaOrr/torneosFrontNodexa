import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject, numberAttribute, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { RadioButtonModule } from 'primeng/radiobutton';
import { apiErrorMessage } from '../../../../core/api/api-error';
import {
  STATUS_LABELS,
  TIEBREAKER_LABELS,
  TournamentDetail,
  TournamentRules,
  TournamentStatus,
  TournamentsApi,
} from '../../../../core/api/tournaments.api';
import { CRUD_UI } from '../../../../core/ui/crud-ui';
import { TournamentReportsComponent } from '../../matches/tournament-reports/tournament-reports.component';
import { RulesFormComponent } from '../rules-form/rules-form.component';

/** /admin/torneos/:tournamentId/configuracion — reglas propias del torneo o las de la liga */
@Component({
  standalone: true,
  selector: 'app-tournament-settings',
  imports: [CommonModule, FormsModule, RouterLink, ...CRUD_UI, RadioButtonModule, RulesFormComponent, TournamentReportsComponent],
  providers: [MessageService],
  templateUrl: './tournament-settings.component.html',
  styleUrls: ['../../../../styles/crud.scss', '../settings.scss'],
})
export class TournamentSettingsComponent implements OnInit {
  @Input({ transform: numberAttribute }) tournamentId!: number;

  private readonly api = inject(TournamentsApi);
  private readonly toast = inject(MessageService);

  tournament = signal<TournamentDetail | null>(null);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  /** 'league' = hereda las reglas de la liga; 'own' = reglas propias */
  mode: 'league' | 'own' = 'league';
  draft: TournamentRules | null = null;
  reportsVisible = false;

  readonly tiebreakerLabels = TIEBREAKER_LABELS;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.get(this.tournamentId).subscribe({
      next: (res) => {
        const t = res.data;
        this.tournament.set(t);
        this.mode = t.rules_config ? 'own' : 'league';
        this.draft = JSON.parse(JSON.stringify(t.rules));
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'No se pudo cargar el torneo'));
        this.loading.set(false);
      },
    });
  }

  statusLabel(s: TournamentStatus): string {
    return STATUS_LABELS[s];
  }

  /** Al pasar a reglas propias se parte de las que aplican hoy */
  onModeChange(): void {
    const t = this.tournament();
    if (this.mode === 'own' && t && !t.rules_config) this.draft = JSON.parse(JSON.stringify(t.league_rules));
  }

  get invalid(): boolean {
    if (this.mode === 'league' || !this.draft) return false;
    const p = this.draft.points;
    return p.win < p.draw || p.draw < p.loss || this.draft.tiebreakers.length === 0 || !this.draft.match_duration_minutes;
  }

  save(): void {
    const t = this.tournament();
    if (!t || this.invalid) return;
    this.saving.set(true);
    const rules_config = this.mode === 'league' ? null : this.draft;
    this.api.update(t.id, { rules_config }).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.add({
          severity: 'success',
          summary: 'Reglas guardadas',
          detail: 'La tabla, el fair play y las sanciones se recalcularon con las reglas nuevas.',
          life: 5000,
        });
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.add({ severity: 'error', summary: 'No se pudieron guardar las reglas', detail: apiErrorMessage(err), life: 7000 });
      },
    });
  }

  tiebreakerText(rules: TournamentRules): string {
    return rules.tiebreakers.map((t) => this.tiebreakerLabels[t]).join(' → ');
  }
}
