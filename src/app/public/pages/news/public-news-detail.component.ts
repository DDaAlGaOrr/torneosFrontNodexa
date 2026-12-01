import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, computed, inject, numberAttribute, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { News } from '../../../core/api/news.api';
import { PublicApi } from '../../../core/api/public.api';
import { ShareButtonComponent } from '../../components/share-button.component';
import { longDayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

/** /:slug/noticias/:newsId — una noticia */
@Component({
  standalone: true,
  selector: 'app-public-news-detail',
  imports: [CommonModule, RouterLink, ShareButtonComponent],
  template: `
    <div class="pub-wrap narrow">
      <a class="back" [routerLink]="['/', slug(), 'noticias']"><i class="pi pi-arrow-left"></i> Noticias</a>
      <div class="pub-card pub-empty" *ngIf="error()">{{ error() }}</div>
      <div class="pub-skeleton" *ngIf="!item() && !error()"></div>
      <article class="pub-card article" *ngIf="item() as n">
        <img *ngIf="n.image_url" [src]="n.image_url" [alt]="n.title" class="article__img" />
        <div class="article__body">
          <small class="article__meta">
            {{ longDayLabel(n.published_at) }}
            <ng-container *ngIf="n.tournament_id">
              · <a [routerLink]="['/', slug(), 'torneo', n.tournament_id]">{{ n.tournament_name }}</a>
            </ng-container>
          </small>
          <h1>{{ n.title }}</h1>
          <p class="article__summary" *ngIf="n.summary">{{ n.summary }}</p>
          <p *ngFor="let p of paragraphs()">{{ p }}</p>
          <div class="article__share"><app-share [text]="n.title" /></div>
        </div>
      </article>
    </div>
  `,
  styleUrls: ['../../public.scss'],
  styles: [
    `
      .narrow { max-width: 780px; }
      .back { display: inline-flex; gap: 6px; align-items: center; margin-bottom: 12px; color: var(--brand-text); font-weight: 600; text-decoration: none; }
      .article { overflow: hidden; }
      .article__img { display: block; width: 100%; max-height: 420px; object-fit: cover; }
      .article__body { padding: 22px 26px 26px; font-size: 17px; line-height: 1.65; }
      .article__body p { margin: 0 0 14px; white-space: pre-line; }
      .article__body h1 { margin: 6px 0 10px; font-size: clamp(26px, 4vw, 36px); line-height: 1.15; letter-spacing: -0.02em; }
      .article__meta { color: var(--muted); font-size: 13px; }
      .article__meta a { color: var(--brand-text); font-weight: 600; text-decoration: none; }
      .article__summary { color: var(--muted); font-size: 19px; }
      .article__share { margin-top: 18px; }
      @media (max-width: 600px) { .article__body { padding: 18px; font-size: 16px; } }
    `,
  ],
})
export class PublicNewsDetailComponent implements OnChanges {
  @Input({ transform: numberAttribute }) newsId!: number;

  private readonly api = inject(PublicApi);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  item = signal<News | null>(null);
  error = signal('');
  readonly longDayLabel = longDayLabel;

  /** Párrafos separados por una línea en blanco */
  paragraphs = computed(() => (this.item()?.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));

  ngOnChanges(): void {
    this.item.set(null);
    this.api.newsItem(this.slug(), this.newsId).subscribe({
      next: (res) => {
        this.item.set(res.data);
        this.league.setTitle(res.data.title);
      },
      error: () => this.error.set('Esta noticia no existe o ya no está publicada.'),
    });
  }
}
