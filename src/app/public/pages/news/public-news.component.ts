import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { News } from '../../../core/api/news.api';
import { PublicApi } from '../../../core/api/public.api';
import { dayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

const PAGE = 12;

/** /:slug/noticias — todas las noticias publicadas */
@Component({
  standalone: true,
  selector: 'app-public-news',
  imports: [CommonModule, RouterLink],
  template: `
    <div class="pub-wrap">
      <div class="pub-head"><div><h2>Noticias</h2><p>Avisos y crónicas de la liga.</p></div></div>
      <div class="list" *ngIf="items().length; else empty">
        <a *ngFor="let n of items()" class="item pub-card" [routerLink]="['/', slug(), 'noticias', n.id]">
          <div class="item__img" *ngIf="n.image_url" [style.background-image]="'url(' + n.image_url + ')'"></div>
          <div class="item__body">
            <small><i class="pi pi-thumbtack" *ngIf="n.pinned"></i> {{ dayLabel(n.published_at) }}<ng-container *ngIf="n.tournament_name"> · {{ n.tournament_name }}</ng-container></small>
            <h3>{{ n.title }}</h3>
            <p *ngIf="n.summary">{{ n.summary }}</p>
          </div>
        </a>
      </div>
      <ng-template #empty>
        <div class="pub-card pub-empty" *ngIf="!loading()">Aún no hay noticias publicadas.</div>
      </ng-template>
      <div class="pub-skeleton" *ngIf="loading()"></div>
      <div class="more" *ngIf="items().length < total() && !loading()">
        <button type="button" class="pub-btn" (click)="loadMore()">Ver más noticias</button>
      </div>
    </div>
  `,
  styleUrls: ['../../public.scss'],
  styles: [
    `
      .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
      .item { display: flex; flex-direction: column; overflow: hidden; color: var(--text); text-decoration: none; }
      .item:hover h3 { color: var(--accent-text); }
      .item__img { height: 170px; background-size: cover; background-position: center; background-color: var(--hover); }
      .item__body { padding: 14px 16px 16px; }
      .item__body small { color: var(--muted); }
      .item__body h3 { margin: 4px 0 6px; font-size: 18px; line-height: 1.3; }
      .item__body p { margin: 0; color: var(--muted); font-size: 14px; }
      .more { display: flex; justify-content: center; margin-top: 20px; }
    `,
  ],
})
export class PublicNewsComponent implements OnInit {
  private readonly api = inject(PublicApi);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  items = signal<News[]>([]);
  total = signal(0);
  loading = signal(true);
  readonly dayLabel = dayLabel;

  ngOnInit(): void {
    this.league.setTitle('Noticias');
    this.fetch();
  }

  loadMore(): void {
    this.fetch();
  }

  private fetch(): void {
    this.loading.set(true);
    this.api.news(this.slug(), PAGE, this.items().length).subscribe({
      next: (res) => {
        this.items.update((list) => [...list, ...res.data.items]);
        this.total.set(res.data.total);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
