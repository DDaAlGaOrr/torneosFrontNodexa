import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { URL_API } from '../../environment/environment';
import { ApiResponse } from './api-response';
import { BracketRound } from './brackets.api';
import { MatchStatus } from './matches.api';
import { News } from './news.api';
import { GoalkeeperRow, PlayerStatRow, PlayerStatsDetail, StatLine, TeamStatRow } from './stats.api';
import { Tiebreaker, TournamentFormat, TournamentStatus } from './tournaments.api';

// API del sitio público (sin sesión). Solo trae datos públicos de la liga.

export interface PublicLeague {
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  about: string;
  contact_email: string;
  contact_phone: string;
  facebook_url: string;
  instagram_url: string;
  website_url: string;
}

export interface PublicTournament {
  id: number;
  name: string;
  description: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  start_date: string | null;
  end_date: string | null;
  sport_name: string;
  sport_slug: string;
  category_name: string | null;
  teams_count: number;
  matches_total: number;
  matches_finished: number;
  matches_live: number;
}

export interface PublicMatch {
  id: number;
  tournament_id: number;
  tournament_name: string;
  status: MatchStatus;
  /** 'AAAA-MM-DD HH:MM' en la hora de la liga */
  scheduled_local: string | null;
  round_id: number;
  round_name: string;
  round_type: 'group' | 'bracket';
  round_order: number;
  group_name: string | null;
  field_name: string | null;
  maps_url: string | null;
  score_home: number;
  score_away: number;
  penalties_home: number | null;
  penalties_away: number | null;
  winner_team_id: number | null;
  home_team_id: number | null;
  home_team: string | null;
  home_short: string | null;
  home_logo: string | null;
  home_color: string | null;
  away_team_id: number | null;
  away_team: string | null;
  away_short: string | null;
  away_logo: string | null;
  away_color: string | null;
}

export interface PublicHome {
  league: PublicLeague;
  tournaments: PublicTournament[];
  live: PublicMatch[];
  upcoming: PublicMatch[];
  results: PublicMatch[];
  news: News[];
}

export interface PublicStandingRow {
  position: number;
  team_id: number;
  team_name: string;
  short_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
  PJ: number; PG: number; PE: number; PP: number; GF: number; GC: number; DG: number; Puntos: number;
  fair_play: number;
}

export interface PublicTournamentDetail {
  tournament: PublicTournament;
  standings: { group_id: number | null; group_name: string | null; standings: PublicStandingRow[] }[];
  rules: { points: { win: number; draw: number; loss: number }; tiebreakers: Tiebreaker[]; match_duration_minutes: number };
}

export interface PublicStats {
  scorers: (PlayerStatRow & { logo_url?: string | null })[];
  assists: PlayerStatRow[];
  goalkeepers: GoalkeeperRow[];
  teams: TeamStatRow[];
  fair_play: PlayerStatRow[];
}

export interface PublicTeamPlayer extends StatLine {
  id: number;
  name: string;
  jersey_number: string | null;
  position: string | null;
  photo_url: string | null;
  is_captain: boolean;
}

export interface PublicTeam {
  team: { id: number; name: string; short_name: string | null; logo_url: string | null; primary_color: string | null; category_name: string | null };
  players: PublicTeamPlayer[];
  tournaments: PublicTournament[];
  matches: PublicMatch[];
  totals: { tournament_id: number; tournament_name: string; PJ: number; PG: number; PE: number; PP: number; GF: number; GC: number; DG: number }[];
}

export interface PublicPlayer {
  player: {
    id: number; name: string; jersey_number: string | null; position: string | null; photo_url: string | null;
    team_id: number; team_name: string; team_short: string | null; team_color: string | null; is_captain: boolean;
  };
  totals: StatLine;
  tournaments: PlayerStatsDetail['tournaments'];
  events: PlayerStatsDetail['events'];
}

export interface PublicSearch {
  teams: { id: number; name: string; short_name: string | null; primary_color: string | null; category_name: string | null }[];
  players: { id: number; name: string; jersey_number: string | null; position: string | null; team_id: number; team_name: string; team_color: string | null }[];
  tournaments: { id: number; name: string; status: TournamentStatus }[];
}

export interface PublicMatchEvent {
  id: number;
  event_type: 'goal' | 'own_goal' | 'yellow_card' | 'red_card';
  minute: number | null;
  team_id: number;
  player_id: number | null;
  player_name: string | null;
  jersey_number: string | null;
  assist_player_id: number | null;
  assist_player_name: string | null;
}

export interface PublicMatchDetail {
  match: PublicMatch;
  events: PublicMatchEvent[];
}

@Injectable({ providedIn: 'root' })
export class PublicApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${URL_API}/public`;

  leagues(): Observable<ApiResponse<Pick<PublicLeague, 'name' | 'slug' | 'logo_url' | 'primary_color'>[]>> {
    return this.http.get<ApiResponse<Pick<PublicLeague, 'name' | 'slug' | 'logo_url' | 'primary_color'>[]>>(`${this.url}/leagues`);
  }
  home(slug: string): Observable<ApiResponse<PublicHome>> {
    return this.http.get<ApiResponse<PublicHome>>(`${this.url}/${slug}`);
  }
  news(slug: string, limit: number, offset: number): Observable<ApiResponse<{ items: News[]; total: number }>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ApiResponse<{ items: News[]; total: number }>>(`${this.url}/${slug}/news`, { params });
  }
  newsItem(slug: string, id: number): Observable<ApiResponse<News>> {
    return this.http.get<ApiResponse<News>>(`${this.url}/${slug}/news/${id}`);
  }
  tournament(slug: string, id: number): Observable<ApiResponse<PublicTournamentDetail>> {
    return this.http.get<ApiResponse<PublicTournamentDetail>>(`${this.url}/${slug}/tournaments/${id}`);
  }
  matches(slug: string, id: number): Observable<ApiResponse<PublicMatch[]>> {
    return this.http.get<ApiResponse<PublicMatch[]>>(`${this.url}/${slug}/tournaments/${id}/matches`);
  }
  match(slug: string, tournamentId: number, matchId: number): Observable<ApiResponse<PublicMatchDetail>> {
    return this.http.get<ApiResponse<PublicMatchDetail>>(`${this.url}/${slug}/tournaments/${tournamentId}/matches/${matchId}`);
  }
  bracket(slug: string, id: number): Observable<ApiResponse<BracketRound[]>> {
    return this.http.get<ApiResponse<BracketRound[]>>(`${this.url}/${slug}/tournaments/${id}/bracket`);
  }
  stats(slug: string, id: number): Observable<ApiResponse<PublicStats>> {
    return this.http.get<ApiResponse<PublicStats>>(`${this.url}/${slug}/tournaments/${id}/stats`);
  }
  team(slug: string, id: number): Observable<ApiResponse<PublicTeam>> {
    return this.http.get<ApiResponse<PublicTeam>>(`${this.url}/${slug}/teams/${id}`);
  }
  player(slug: string, id: number): Observable<ApiResponse<PublicPlayer>> {
    return this.http.get<ApiResponse<PublicPlayer>>(`${this.url}/${slug}/players/${id}`);
  }
  search(slug: string, q: string): Observable<ApiResponse<PublicSearch>> {
    return this.http.get<ApiResponse<PublicSearch>>(`${this.url}/${slug}/search`, { params: new HttpParams().set('q', q) });
  }
  /** Dirección del canal de avisos en vivo (Server-Sent Events) */
  streamUrl(slug: string): string {
    return `${this.url}/${slug}/stream`;
  }
}
