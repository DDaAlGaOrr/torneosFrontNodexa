import { MatchStatus } from '../core/api/matches.api';
import { TournamentStatus } from '../core/api/tournaments.api';

/** 'AAAA-MM-DD HH:MM' (hora de la liga) -> Date local, sin pasar por UTC */
export function localDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const [d, t = '00:00'] = s.split(' ');
  const [y, m, day] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, m - 1, day, h || 0, mi || 0);
}

const dayFmt = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
const longFmt = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** "mar 10 nov" */
export function dayLabel(s: string | null | undefined): string {
  const d = localDate(s);
  return d ? dayFmt.format(d).replace(/\./g, '') : 'Por programar';
}

/** "martes, 10 de noviembre de 2026" */
export function longDayLabel(s: string | null | undefined): string {
  const d = localDate(s);
  return d ? longFmt.format(d) : '';
}

/** "09:00" */
export function timeLabel(s: string | null | undefined): string {
  return s && s.length >= 16 ? s.slice(11, 16) : '';
}

export const PUBLIC_MATCH_STATUS: Record<MatchStatus, string> = {
  scheduled: 'Programado',
  in_progress: 'En vivo',
  finished: 'Final',
  postponed: 'Suspendido',
  cancelled: 'Cancelado',
};

export const PUBLIC_TOURNAMENT_STATUS: Record<TournamentStatus, string> = {
  draft: 'Próximamente',
  registration: 'Inscripciones',
  in_progress: 'En juego',
  finished: 'Terminado',
  archived: 'Archivado',
  cancelled: 'Cancelado',
};

/** Texto blanco o negro según el color de fondo (para escudos de color) */
export function contrastText(hex: string | null | undefined): string {
  const h = (hex || '#9ca3af').replace('#', '');
  if (h.length !== 6) return '#fff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111827' : '#ffffff';
}

/** Iniciales para el escudo: nombre corto o primeras letras */
export function badgeText(name: string | null | undefined, short?: string | null): string {
  if (short) return short.slice(0, 3).toUpperCase();
  if (!name) return '?';
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? words.map((w) => w[0]).join('') : name).slice(0, 3).toUpperCase();
}
