import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { URL_API } from '../../environment/environment';
import { ApiResponse, MessageResponse } from './api-response';

export type NewsStatus = 'draft' | 'published';

export interface News {
  id: number;
  tournament_id: number | null;
  tournament_name: string | null;
  title: string;
  summary: string | null;
  body: string;
  image_url: string | null;
  status: NewsStatus;
  pinned: boolean;
  /** 'AAAA-MM-DD HH:MM' */
  published_at: string | null;
  updated_at: string;
  author_name: string | null;
}

export interface NewsPayload {
  tournament_id: number | null;
  title: string;
  summary: string;
  body: string;
  image_url: string;
  status: NewsStatus;
  pinned: boolean;
}

@Injectable({ providedIn: 'root' })
export class NewsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${URL_API}/news`;

  list(): Observable<ApiResponse<News[]>> {
    return this.http.get<ApiResponse<News[]>>(this.url);
  }
  create(body: NewsPayload): Observable<ApiResponse<News>> {
    return this.http.post<ApiResponse<News>>(this.url, body);
  }
  update(id: number, body: NewsPayload): Observable<ApiResponse<News>> {
    return this.http.put<ApiResponse<News>>(`${this.url}/${id}`, body);
  }
  remove(id: number): Observable<ApiResponse<MessageResponse>> {
    return this.http.delete<ApiResponse<MessageResponse>>(`${this.url}/${id}`);
  }
}
