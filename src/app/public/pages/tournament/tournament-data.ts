import { PublicMatch, PublicStandingRow, PublicTournamentDetail } from '../../../core/api/public.api';

export type FormResult = 'w' | 'd' | 'l';
export const FORM_LETTER: Record<FormResult, string> = { w: 'G', d: 'E', l: 'P' };
export const FORM_TITLE: Record<FormResult, string> = { w: 'Ganado', d: 'Empatado', l: 'Perdido' };

/** Fila de la tabla con su grupo (para las fichas y la lista de equipos) */
export interface TeamEntry extends PublicStandingRow {
  group_name: string | null;
}

/** Partidos del equipo en el torneo, en orden de fecha */
export function teamMatches(teamId: number, matches: PublicMatch[]): PublicMatch[] {
  return matches
    .filter((m) => m.home_team_id === teamId || m.away_team_id === teamId)
    .sort((a, b) => (a.scheduled_local ?? '9999').localeCompare(b.scheduled_local ?? '9999') || a.round_order - b.round_order || a.id - b.id);
}

/** Resultado de un partido terminado visto desde el equipo (los penales definen al ganador) */
export function resultFor(teamId: number, m: PublicMatch): FormResult {
  if (m.winner_team_id) return m.winner_team_id === teamId ? 'w' : 'l';
  if (m.score_home === m.score_away) return 'd';
  const own = m.home_team_id === teamId ? m.score_home : m.score_away;
  const rival = m.home_team_id === teamId ? m.score_away : m.score_home;
  return own > rival ? 'w' : 'l';
}

/** Últimos `n` resultados (el más reciente al final) */
export function teamForm(teamId: number, matches: PublicMatch[], n = 5): FormResult[] {
  return teamMatches(teamId, matches)
    .filter((m) => m.status === 'finished')
    .slice(-n)
    .map((m) => resultFor(teamId, m));
}

/** Todos los equipos inscritos con su grupo y posición */
export function teamEntries(detail: PublicTournamentDetail): TeamEntry[] {
  return detail.standings.flatMap((g) => g.standings.map((s) => ({ ...s, group_name: g.group_name })));
}
