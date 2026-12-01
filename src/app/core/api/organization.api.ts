import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { URL_API } from '../../environment/environment';
import { ApiResponse } from './api-response';
import { Tiebreaker, TournamentRules } from './tournaments.api';

/** GET /organization — la liga del usuario y su configuración */
export interface Organization {
  id: number;
  name: string;
  /** Dirección pública: <sitio>/<slug> */
  slug: string | null;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  public_enabled: boolean;
  about: string;
  contact_email: string;
  contact_phone: string;
  facebook_url: string;
  instagram_url: string;
  website_url: string;
  /** Reglas propias de la liga (null = valores del sistema) */
  rules_config: Partial<TournamentRules> | null;
  /** Las que aplican a los torneos sin reglas propias */
  rules: TournamentRules;
  default_rules: TournamentRules;
  tiebreaker_options: Tiebreaker[];
}

export type OrganizationPayload = Partial<
  Pick<
    Organization,
    | 'name' | 'slug' | 'logo_url' | 'primary_color' | 'secondary_color' | 'public_enabled' | 'about'
    | 'contact_email' | 'contact_phone' | 'facebook_url' | 'instagram_url' | 'website_url' | 'rules_config'
  >
>;

@Injectable({ providedIn: 'root' })
export class OrganizationApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${URL_API}/organization`;

  get(): Observable<ApiResponse<Organization>> {
    return this.http.get<ApiResponse<Organization>>(this.url);
  }
  update(body: OrganizationPayload): Observable<ApiResponse<Organization>> {
    return this.http.put<ApiResponse<Organization>>(this.url, body);
  }
}
