import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { URL_API } from '../../environment/environment';
import { ApiResponse } from './api-response';

export interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  old_values: any;
  new_values: any;
  /** 'AAAA-MM-DD HH:MM:SS' en la hora de la liga */
  created_local: string;
  user_id: number;
  user_name: string;
  user_role: string;
}

export interface AuditFilters {
  action?: string | null;
  entity_type?: string | null;
  entity_id?: number | null;
  user_id?: number | null;
  /** AAAA-MM-DD */
  date_from?: string | null;
  date_to?: string | null;
  limit: number;
  offset: number;
}

export interface AuditFacets {
  actions: { action: string; total: number }[];
  users: { id: number; name: string; role: string }[];
}

/** Descripción en español de cada acción que guarda la API */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'match.finish': 'Finalizó un partido',
  'match.reopen': 'Reabrió un partido',
  'match.update': 'Cambió un partido (horario, cancha o estatus)',
  'match.delete': 'Eliminó un partido',
  'match.referee_assign': 'Asignó un árbitro',
  'match.referee_remove': 'Quitó un árbitro',
  'match_event.create': 'Registró una incidencia',
  'match_event.delete': 'Borró una incidencia',
  'schedule.generate': 'Generó el calendario',
  'bracket.generate': 'Generó la eliminatoria',
  'group.move_team': 'Movió un equipo de grupo',
  'sanction.status': 'Cambió una sanción',
  'tournament.recalculate': 'Recalculó el torneo',
  'tournament.update': 'Editó un torneo',
  'tournament.rules': 'Cambió las reglas de un torneo',
  'tournament.status': 'Cambió el estatus de un torneo',
  'organization.update': 'Cambió la configuración de la liga',
  'news.create': 'Creó una noticia',
  'news.update': 'Editó una noticia',
  'news.publish': 'Publicó una noticia',
  'news.unpublish': 'Retiró una noticia',
  'news.delete': 'Eliminó una noticia',
  'user.change_role': 'Cambió el rol de un usuario',
  'user.reset_password': 'Restableció una contraseña',
};

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  match: 'Partido',
  match_event: 'Incidencia',
  tournament: 'Torneo',
  organization: 'Liga',
  news: 'Noticia',
  user: 'Usuario',
  sanction: 'Sanción',
};

@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${URL_API}/audit-logs`;

  list(f: AuditFilters): Observable<ApiResponse<{ items: AuditLog[]; total: number }>> {
    let params = new HttpParams().set('with_total', '1').set('limit', f.limit).set('offset', f.offset);
    for (const key of ['action', 'entity_type', 'entity_id', 'user_id', 'date_from', 'date_to'] as const) {
      const v = f[key];
      if (v !== null && v !== undefined && v !== '') params = params.set(key, String(v));
    }
    return this.http.get<ApiResponse<{ items: AuditLog[]; total: number }>>(this.url, { params });
  }
  facets(): Observable<ApiResponse<AuditFacets>> {
    return this.http.get<ApiResponse<AuditFacets>>(`${this.url}/facets`);
  }
}
