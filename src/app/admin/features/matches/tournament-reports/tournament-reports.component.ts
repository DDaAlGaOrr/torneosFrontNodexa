import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Observable, map } from 'rxjs';
import { apiErrorMessage } from '../../../../core/api/api-error';
import { GroupsApi } from '../../../../core/api/groups.api';
import { MATCH_STATUS_LABELS, MatchesApi } from '../../../../core/api/matches.api';
import { StatsApi } from '../../../../core/api/stats.api';
import { CsvCell, downloadCsv, slugify } from '../../../../core/ui/csv';
import { CRUD_UI } from '../../../../core/ui/crud-ui';

interface ReportDef {
  key: string;
  title: string;
  description: string;
  icon: string;
  build: () => Observable<{ header: string[]; rows: CsvCell[][] }>;
}

const SANCTION_LABELS: Record<string, string> = { pending: 'Pendiente', served: 'Cumplida', appealed: 'Apelada' };

/**
 * Diálogo de reportes del torneo: cada reporte se descarga como CSV (se abre directo en Excel
 * o Google Sheets). Los datos salen de los mismos endpoints que las pantallas.
 */
@Component({
  standalone: true,
  selector: 'app-tournament-reports',
  imports: [CommonModule, ...CRUD_UI],
  templateUrl: './tournament-reports.component.html',
  styleUrls: ['./tournament-reports.component.scss'],
})
export class TournamentReportsComponent {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Input({ required: true }) tournamentId!: number;
  @Input() tournamentName = '';

  private readonly matchesApi = inject(MatchesApi);
  private readonly groupsApi = inject(GroupsApi);
  private readonly statsApi = inject(StatsApi);
  /** El toast lo pinta la pantalla que abre el diálogo (comparten MessageService) */
  private readonly toast = inject(MessageService, { optional: true });

  busy = signal<string | null>(null);

  readonly reports: ReportDef[] = [
    {
      key: 'tabla',
      title: 'Tabla de posiciones',
      description: 'Por grupo, con PJ, G, E, P, goles, diferencia, puntos y fair play.',
      icon: 'pi pi-list',
      build: () =>
        this.groupsApi.standings(this.tournamentId).pipe(
          map((res) => ({
            header: ['Grupo', 'Pos.', 'Equipo', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts', 'Fair play'],
            rows: res.data.flatMap((g) =>
              g.standings.map((s) => [g.group_name ?? 'General', s.position, s.team_name, s.PJ, s.PG, s.PE, s.PP, s.GF, s.GC, s.DG, s.Puntos, s.fair_play]),
            ),
          })),
        ),
    },
    {
      key: 'resultados',
      title: 'Partidos y resultados',
      description: 'Todos los partidos con fecha, cancha, marcador, penales, estatus y árbitros.',
      icon: 'pi pi-calendar',
      build: () =>
        this.matchesApi.listByTournament(this.tournamentId).pipe(
          map((res) => ({
            header: ['Jornada', 'Grupo', 'Fecha', 'Cancha', 'Local', 'Goles local', 'Goles visitante', 'Visitante', 'Penales', 'Estatus', 'Árbitros'],
            rows: res.data.map((m) => [
              m.round_name,
              m.group_name ?? '',
              m.scheduled_local ?? '',
              m.field_name ?? '',
              m.home_team ?? 'Por definir',
              m.status === 'scheduled' ? '' : m.score_home,
              m.status === 'scheduled' ? '' : m.score_away,
              m.away_team ?? 'Por definir',
              m.penalties_home !== null ? `${m.penalties_home}-${m.penalties_away}` : '',
              MATCH_STATUS_LABELS[m.status],
              m.referees.map((r) => `${r.name} (${r.role})`).join('; '),
            ]),
          })),
        ),
    },
    {
      key: 'goleadores',
      title: 'Goleadores',
      description: 'Jugadores con goles, ordenados de más a menos.',
      icon: 'pi pi-star',
      build: () =>
        this.statsApi.topScorers(this.tournamentId).pipe(
          map((res) => ({
            header: ['Pos.', 'Jugador', 'Número', 'Equipo', 'Goles', 'Asistencias'],
            rows: res.data.map((r, i) => [i + 1, r.player_name, r.jersey_number ?? '', r.team_name, r.goals, r.assists]),
          })),
        ),
    },
    {
      key: 'asistencias',
      title: 'Asistencias',
      description: 'Jugadores con asistencias.',
      icon: 'pi pi-send',
      build: () =>
        this.statsApi.assists(this.tournamentId).pipe(
          map((res) => ({
            header: ['Pos.', 'Jugador', 'Número', 'Equipo', 'Asistencias', 'Goles'],
            rows: res.data.map((r, i) => [i + 1, r.player_name, r.jersey_number ?? '', r.team_name, r.assists, r.goals]),
          })),
        ),
    },
    {
      key: 'porteros',
      title: 'Porteros',
      description: 'Goles recibidos, promedio y porterías en cero de cada equipo.',
      icon: 'pi pi-shield',
      build: () =>
        this.statsApi.goalkeepers(this.tournamentId).pipe(
          map((res) => ({
            header: ['Portero', 'Número', 'Equipo', 'PJ', 'Goles recibidos', 'Promedio', 'En cero'],
            rows: res.data.map((r) => [r.player_name, r.jersey_number ?? '', r.team_name ?? '', r.PJ, r.goals_against, r.goals_against_avg ?? '', r.clean_sheets]),
          })),
        ),
    },
    {
      key: 'equipos',
      title: 'Estadísticas por equipo',
      description: 'Todas las fases: partidos, goles, tarjetas y fair play.',
      icon: 'pi pi-users',
      build: () =>
        this.statsApi.teams(this.tournamentId).pipe(
          map((res) => ({
            header: ['Equipo', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'En cero', 'Amarillas', 'Rojas', 'Fair play'],
            rows: res.data.map((t) => [t.team_name, t.PJ, t.PG, t.PE, t.PP, t.GF, t.GC, t.DG, t.clean_sheets, t.yellow_cards, t.red_cards, t.fair_play]),
          })),
        ),
    },
    {
      key: 'fair-play',
      title: 'Fair play (jugadores)',
      description: 'Tarjetas por jugador y puntos de penalización.',
      icon: 'pi pi-flag',
      build: () =>
        this.statsApi.fairPlay(this.tournamentId).pipe(
          map((res) => ({
            header: ['Jugador', 'Número', 'Equipo', 'Amarillas', 'Rojas', 'Puntos de penalización'],
            rows: res.data.map((r) => [r.player_name, r.jersey_number ?? '', r.team_name, r.yellow_cards, r.red_cards, r.penalty_points ?? '']),
          })),
        ),
    },
    {
      key: 'sanciones',
      title: 'Sanciones',
      description: 'Suspensiones con su motivo y estatus.',
      icon: 'pi pi-ban',
      build: () =>
        this.statsApi.sanctions(this.tournamentId).pipe(
          map((res) => ({
            header: ['Jugador', 'Número', 'Equipo', 'Motivo', 'Partidos', 'Estatus', 'Fecha'],
            rows: res.data.map((s) => [
              s.player_name ?? '', s.jersey_number ?? '', s.team_name ?? '', s.reason, s.matches_suspended,
              SANCTION_LABELS[s.status] ?? s.status, String(s.created_at).slice(0, 10),
            ]),
          })),
        ),
    },
  ];

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  download(report: ReportDef): void {
    this.busy.set(report.key);
    report.build().subscribe({
      next: ({ header, rows }) => {
        this.busy.set(null);
        const today = new Date();
        const stamp = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
        downloadCsv(`${slugify(this.tournamentName)}-${report.key}-${stamp}`, header, rows);
        if (!rows.length) this.toast?.add({ severity: 'info', summary: 'Reporte vacío', detail: 'Se descargó solo el encabezado: aún no hay datos.' });
      },
      error: (err) => {
        this.busy.set(null);
        this.toast?.add({ severity: 'error', summary: 'No se pudo generar el reporte', detail: apiErrorMessage(err), life: 7000 });
      },
    });
  }
}
