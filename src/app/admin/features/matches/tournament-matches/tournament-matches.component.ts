import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, computed, inject, numberAttribute, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { Observable, concat, forkJoin, toArray } from 'rxjs';
import { apiErrorMessage } from '../../../../core/api/api-error';
import {
  MATCH_STATUS_LABELS,
  MATCH_STATUS_SEVERITY,
  MatchRow,
  MatchStatus,
  MatchesApi,
  REFEREE_ROLES,
  RefereeConflict,
} from '../../../../core/api/matches.api';
import { TournamentDetail, TournamentsApi } from '../../../../core/api/tournaments.api';
import { ManagedUser, UsersApi } from '../../../../core/api/users.api';
import { CRUD_UI } from '../../../../core/ui/crud-ui';
import { TournamentReportsComponent } from '../tournament-reports/tournament-reports.component';

/** Partidos a los que todavía se les puede cambiar el arbitraje */
const OPEN_STATUSES: MatchStatus[] = ['scheduled', 'postponed', 'in_progress'];

@Component({
  standalone: true,
  selector: 'app-tournament-matches',
  imports: [CommonModule, FormsModule, RouterLink, ...CRUD_UI, DropdownModule, TournamentReportsComponent],
  providers: [MessageService],
  templateUrl: './tournament-matches.component.html',
  styleUrls: ['../../../../styles/crud.scss', '../matches.scss', './tournament-matches.component.scss'],
})
export class TournamentMatchesComponent implements OnInit {
  /** Llega desde la ruta /admin/torneos/:tournamentId/partidos */
  @Input({ transform: numberAttribute }) tournamentId!: number;

  private readonly matchesApi = inject(MatchesApi);
  private readonly tournamentsApi = inject(TournamentsApi);
  private readonly usersApi = inject(UsersApi);
  private readonly toast = inject(MessageService);

  tournament = signal<TournamentDetail | null>(null);
  items = signal<MatchRow[]>([]);
  referees = signal<ManagedUser[]>([]);
  loading = signal(true);
  busy = signal(false);
  error = signal('');
  statusFilter: MatchStatus | null = null;
  onlyWithoutReferee = false;
  /** Partidos marcados para asignarles árbitro de una vez */
  selected: MatchRow[] = [];
  reportsVisible = false;

  readonly statusOptions = (Object.keys(MATCH_STATUS_LABELS) as MatchStatus[]).map((value) => ({
    value,
    label: MATCH_STATUS_LABELS[value],
  }));
  readonly roleOptions = REFEREE_ROLES.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }));

  // ── Diálogo de árbitros ───────────────────────────────────────────────────
  refVisible = false;
  /** Partidos del diálogo: uno (desde la fila) o varios (selección) */
  refMatches = signal<MatchRow[]>([]);
  refUserId: number | null = null;
  refRole = 'principal';
  conflicts = signal<RefereeConflict[]>([]);

  locked = computed(() => !!this.tournament()?.locked);
  activeReferees = computed(() => this.referees().filter((u) => Number(u.active) === 1).map((u) => ({ id: u.id, name: u.name })));
  /** En el diálogo de un solo partido, sus árbitros actuales (se actualizan al asignar o quitar) */
  refCurrent = computed(() => {
    const list = this.refMatches();
    if (list.length !== 1) return [];
    return this.items().find((m) => m.id === list[0].id)?.referees ?? [];
  });

  counts = computed(() => {
    const all = this.items();
    return {
      total: all.length,
      finished: all.filter((m) => m.status === 'finished').length,
      live: all.filter((m) => m.status === 'in_progress').length,
      withoutReferee: all.filter((m) => OPEN_STATUSES.includes(m.status) && m.home_team_id && m.referees.length === 0).length,
    };
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      tournament: this.tournamentsApi.get(this.tournamentId),
      matches: this.matchesApi.listByTournament(this.tournamentId),
      referees: this.usersApi.list('referee'),
    }).subscribe({
      next: (res) => {
        this.tournament.set(res.tournament.data);
        this.items.set(res.matches.data);
        this.referees.set(res.referees.data);
        this.selected = [];
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'No se pudieron cargar los partidos'));
        this.loading.set(false);
      },
    });
  }

  private reloadMatches(): void {
    this.matchesApi.listByTournament(this.tournamentId).subscribe({ next: (res) => this.items.set(res.data) });
  }

  filtered(): MatchRow[] {
    return this.items().filter(
      (m) =>
        (!this.statusFilter || m.status === this.statusFilter) &&
        (!this.onlyWithoutReferee || (m.referees.length === 0 && OPEN_STATUSES.includes(m.status))),
    );
  }

  canReferee(m: MatchRow): boolean {
    return !this.locked() && OPEN_STATUSES.includes(m.status);
  }

  refereeNames(m: MatchRow): string {
    return m.referees.map((r) => (r.role === 'principal' ? r.name : `${r.name} (${r.role})`)).join(', ');
  }

  statusLabel(s: MatchStatus): string {
    return MATCH_STATUS_LABELS[s];
  }
  statusSeverity(s: MatchStatus): string | undefined {
    return MATCH_STATUS_SEVERITY[s];
  }

  // ── Árbitros ──────────────────────────────────────────────────────────────
  openReferees(matches: MatchRow[]): void {
    const open = matches.filter((m) => this.canReferee(m));
    if (!open.length) {
      this.toast.add({ severity: 'warn', summary: 'Sin partidos para asignar', detail: 'Los partidos finalizados o cancelados no cambian de árbitro.' });
      return;
    }
    this.refMatches.set(open);
    this.refUserId = null;
    this.refRole = 'principal';
    this.conflicts.set([]);
    this.refVisible = true;
  }

  assign(): void {
    const userId = this.refUserId;
    if (!userId) return;
    const requests: Observable<{ data: { conflicts: RefereeConflict[] } }>[] = this.refMatches().map((m) =>
      this.matchesApi.assignReferee(this.tournamentId, m.id, userId, this.refRole),
    );
    this.busy.set(true);
    // En fila para no saturar la API cuando son muchos partidos
    concat(...requests)
      .pipe(toArray())
      .subscribe({
        next: (results) => {
          this.busy.set(false);
          const conflicts = results.flatMap((r) => r.data.conflicts ?? []);
          const many = this.refMatches().length > 1;
          this.toast.add({
            severity: 'success',
            summary: many ? `Árbitro asignado a ${results.length} partidos` : 'Árbitro asignado',
          });
          this.conflicts.set(conflicts);
          this.refUserId = null;
          this.reloadMatches();
          if (many && !conflicts.length) this.refVisible = false;
          this.selected = [];
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.add({ severity: 'error', summary: 'No se pudo asignar', detail: apiErrorMessage(err), life: 7000 });
          this.reloadMatches();
        },
      });
  }

  unassign(userId: number): void {
    const match = this.refMatches()[0];
    if (!match) return;
    this.busy.set(true);
    this.matchesApi.removeReferee(this.tournamentId, match.id, userId).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.add({ severity: 'success', summary: 'Árbitro quitado del partido' });
        this.reloadMatches();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.add({ severity: 'error', summary: 'No se pudo quitar', detail: apiErrorMessage(err), life: 7000 });
      },
    });
  }

  matchLabel(m: MatchRow): string {
    return `${m.home_team || 'Por definir'} vs ${m.away_team || 'Por definir'}`;
  }
}
