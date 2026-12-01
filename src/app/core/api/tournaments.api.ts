import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { URL_API } from '../../environment/environment';
import { ApiResponse, MessageResponse } from './api-response';

export type TournamentFormat = 'bracket' | 'groups_knockout' | 'league' | 'mixed';
export type TournamentStatus = 'draft' | 'registration' | 'in_progress' | 'finished' | 'archived' | 'cancelled';

export interface Tournament {
  id: number;
  name: string;
  description: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  max_teams: number;
  /** AAAA-MM-DD */
  start_date: string | null;
  end_date: string | null;
  sport_id: number;
  sport_name: string;
  sport_slug: string;
  category_id: number | null;
  category_name: string | null;
  /** Equipos con inscripción confirmada */
  teams_count: number;
}

export interface TournamentPayload {
  name: string;
  sport_id: number;
  category_id: number | null;
  format: TournamentFormat;
  max_teams: number;
  description: string;
  start_date: string | null;
  end_date: string | null;
  /** Reglas propias del torneo; null = usa las de la liga */
  rules_config?: Partial<TournamentRules> | null;
}

export type Tiebreaker = 'points' | 'goal_diff' | 'goals_for' | 'goals_against' | 'fair_play' | 'wins';

export interface TournamentRules {
  points: { win: number; draw: number; loss: number };
  fair_play: { yellow: number; red: number };
  red_card_suspension_matches: number;
  yellow_sin_bin_minutes: number;
  match_duration_minutes: number;
  tiebreakers: Tiebreaker[];
}

export const TIEBREAKER_LABELS: Record<Tiebreaker, string> = {
  points: 'Puntos',
  goal_diff: 'Diferencia de goles',
  goals_for: 'Goles a favor',
  goals_against: 'Menos goles en contra',
  fair_play: 'Fair play (menos tarjetas)',
  wins: 'Partidos ganados',
};

/** GET /tournaments/:id */
export interface TournamentDetail extends Tournament {
  /** Reglas propias (null = hereda las de la liga) */
  rules_config: Partial<TournamentRules> | null;
  league_rules: TournamentRules;
  /** Las que aplican: liga + propias */
  rules: TournamentRules;
  tiebreaker_options: Tiebreaker[];
  matches: { total: number; finished: number; cancelled: number; live: number; pending: number };
  /** Terminado, archivado o cancelado: no admite cambios */
  locked: boolean;
}

/** Estatus en los que el torneo es de solo lectura */
export const LOCKED_STATUSES: TournamentStatus[] = ['finished', 'archived', 'cancelled'];

export interface Enrollment {
  enrollment_id: number;
  team_id: number;
  name: string;
  short_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
  payment_status: 'pending' | 'partial' | 'paid' | null;
  enrollment_status: 'pending' | 'confirmed' | 'withdrawn';
}

export const FORMAT_LABELS: Record<TournamentFormat, string> = {
  bracket: 'Eliminación directa',
  groups_knockout: 'Grupos + eliminatoria',
  league: 'Liga (todos contra todos)',
  mixed: 'Mixto',
};

export const STATUS_LABELS: Record<TournamentStatus, string> = {
  draft: 'Borrador',
  registration: 'Inscripciones abiertas',
  in_progress: 'En juego',
  finished: 'Finalizado',
  archived: 'Archivado',
  cancelled: 'Cancelado',
};

@Injectable({ providedIn: 'root' })
export class TournamentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${URL_API}/tournaments`;

  list(): Observable<ApiResponse<Tournament[]>> {
    return this.http.get<ApiResponse<Tournament[]>>(this.url);
  }
  create(body: TournamentPayload): Observable<ApiResponse<{ id: number; name: string; status: TournamentStatus }>> {
    return this.http.post<ApiResponse<{ id: number; name: string; status: TournamentStatus }>>(this.url, body);
  }
  /** Al editar se puede enviar solo lo que cambia, pero la pantalla manda el formulario completo. */
  update(id: number, body: Partial<TournamentPayload>): Observable<ApiResponse<MessageResponse>> {
    return this.http.put<ApiResponse<MessageResponse>>(`${this.url}/${id}`, body);
  }
  get(id: number): Observable<ApiResponse<TournamentDetail>> {
    return this.http.get<ApiResponse<TournamentDetail>>(`${this.url}/${id}`);
  }
  /** Terminar con partidos pendientes responde 409 si no se manda force */
  changeStatus(id: number, status: TournamentStatus, force = false): Observable<ApiResponse<{ message: string; status: TournamentStatus }>> {
    return this.http.put<ApiResponse<{ message: string; status: TournamentStatus }>>(`${this.url}/${id}/status`, { status, force });
  }
  remove(id: number): Observable<ApiResponse<MessageResponse>> {
    return this.http.delete<ApiResponse<MessageResponse>>(`${this.url}/${id}`);
  }

  enrolled(id: number): Observable<ApiResponse<Enrollment[]>> {
    return this.http.get<ApiResponse<Enrollment[]>>(`${this.url}/${id}/teams`);
  }
  enroll(id: number, teamId: number): Observable<ApiResponse<{ id: number }>> {
    return this.http.post<ApiResponse<{ id: number }>>(`${this.url}/${id}/teams`, { team_id: teamId });
  }
  withdraw(id: number, teamId: number): Observable<ApiResponse<MessageResponse>> {
    return this.http.delete<ApiResponse<MessageResponse>>(`${this.url}/${id}/teams/${teamId}`);
  }
}
