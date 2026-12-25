import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PublicApi, PublicSearch } from '../../../core/api/public.api';
import { TeamBadgeComponent } from '../../components/team-badge.component';
import { PUBLIC_TOURNAMENT_STATUS } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

/** /:slug/buscar?q= — equipos, jugadores y torneos de la liga */
@Component({
  standalone: true,
  selector: 'app-public-search',
  imports: [CommonModule, FormsModule, RouterLink, TeamBadgeComponent],
  template: `
    <div class="pub-wrap narrow">
      <form class="box" (ngSubmit)="go()" role="search">
        <i class="pi pi-search"></i>
        <input name="q" [(ngModel)]="text" placeholder="Busca un equipo, jugador o torneo" aria-label="Buscar" autofocus />
      </form>

      <p class="hint" *ngIf="(q || '').trim().length < 2">Escribe al menos 2 letras.</p>

      <ng-container *ngIf="result() as r">
        <div class="pub-card pub-empty" *ngIf="!r.teams.length && !r.players.length && !r.tournaments.length">
          No encontramos resultados para "{{ q }}".
        </div>

        <section class="pub-section" *ngIf="r.teams.length">
          <div class="pub-head"><div><h2>Equipos</h2></div></div>
          <div class="pub-card results">
            <a *ngFor="let t of r.teams" [routerLink]="['/', slug(), 'equipo', t.id]">
              <app-team-badge [name]="t.name" [short]="t.short_name" [color]="t.primary_color" [size]="30" />
              <span><strong>{{ t.name }}</strong><small>{{ t.category_name || 'Categoría libre' }}</small></span>
            </a>
          </div>
        </section>

        <section class="pub-section" *ngIf="r.players.length">
          <div class="pub-head"><div><h2>Jugadores</h2></div></div>
          <div class="pub-card results">
            <a *ngFor="let p of r.players" [routerLink]="['/', slug(), 'jugador', p.id]">
              <app-team-badge [name]="p.team_name" [color]="p.team_color" [size]="30" />
              <span><strong>{{ p.name }}<ng-container *ngIf="p.jersey_number"> · #{{ p.jersey_number }}</ng-container></strong>
                <small>{{ p.team_name }}<ng-container *ngIf="p.position"> · {{ p.position }}</ng-container></small></span>
            </a>
          </div>
        </section>

        <section class="pub-section" *ngIf="r.tournaments.length">
          <div class="pub-head"><div><h2>Torneos</h2></div></div>
          <div class="pub-card results">
            <a *ngFor="let t of r.tournaments" [routerLink]="['/', slug(), 'torneo', t.id]">
              <i class="pi pi-trophy trophy"></i>
              <span><strong>{{ t.name }}</strong><small>{{ statusLabel[t.status] }}</small></span>
            </a>
          </div>
        </section>
      </ng-container>
    </div>
  `,
  styleUrls: ['../../public.scss'],
  styles: [
    `
      .narrow { max-width: 780px; }
      .box { display: flex; align-items: center; gap: 10px; padding: 0 16px; height: 52px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); }
      .box input { flex: 1; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 16px; }
      .box .pi { color: var(--muted); }
      .hint { color: var(--muted); }
      .results { display: flex; flex-direction: column; padding: 4px; }
      .results a { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; color: var(--text); text-decoration: none; }
      .results a:hover { background: var(--hover); }
      .results span { display: flex; flex-direction: column; }
      .results small { color: var(--muted); }
      .trophy { width: 30px; text-align: center; font-size: 18px; color: var(--brand-text); }
    `,
  ],
})
export class PublicSearchComponent implements OnChanges {
  /** ?q= */
  @Input() q: string | undefined;

  private readonly api = inject(PublicApi);
  private readonly router = inject(Router);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  text = '';
  result = signal<PublicSearch | null>(null);
  readonly statusLabel = PUBLIC_TOURNAMENT_STATUS;

  ngOnChanges(): void {
    this.text = this.q ?? '';
    this.league.setTitle('Buscar');
    const q = (this.q ?? '').trim();
    if (q.length < 2) {
      this.result.set(null);
      return;
    }
    this.api.search(this.slug(), q).subscribe({ next: (res) => this.result.set(res.data) });
  }

  go(): void {
    this.router.navigate([], { queryParams: { q: this.text.trim() || null }, replaceUrl: true });
  }
}
