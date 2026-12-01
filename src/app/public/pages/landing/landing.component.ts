import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { PublicApi, PublicLeague } from '../../../core/api/public.api';
import { TeamBadgeComponent } from '../../components/team-badge.component';
import { PublicLeagueService } from '../../public-league.service';

/** / — portada general: ligas con sitio público y acceso al panel */
@Component({
  standalone: true,
  selector: 'app-landing',
  imports: [CommonModule, RouterLink, TeamBadgeComponent],
  template: `
    <div class="pub" [class.dark]="league.dark()" style="--brand: #1f7a4d; --brand2: #f5b301; --on-brand: #fff">
      <header class="hero">
        <div class="pub-wrap hero__inner">
          <span class="hero__tag">Torneos deportivos</span>
          <h1>Resultados, tablas y calendario de tu liga, en vivo</h1>
          <p>Consulta los torneos, sigue los partidos al momento y revisa las estadísticas de equipos y jugadores.</p>
          <div class="hero__actions">
            <a routerLink="/login" class="pub-btn hero__login"><i class="pi pi-lock"></i> Entrar al panel</a>
            <button type="button" class="hero__theme" (click)="league.toggleTheme()" [attr.aria-label]="league.dark() ? 'Tema claro' : 'Tema oscuro'">
              <i class="pi" [class.pi-sun]="league.dark()" [class.pi-moon]="!league.dark()"></i>
            </button>
          </div>
        </div>
      </header>

      <main class="pub-wrap main">
        <div class="pub-section__head"><h2>Ligas</h2></div>
        <div class="leagues" *ngIf="leagues().length; else none">
          <a *ngFor="let l of leagues()" class="pub-card league" [routerLink]="['/', l.slug]" [style.--league]="l.primary_color">
            <img *ngIf="l.logo_url; else badge" [src]="l.logo_url" alt="" class="league__logo" />
            <ng-template #badge><app-team-badge [name]="l.name" [color]="l.primary_color" [size]="48" /></ng-template>
            <span class="league__name">{{ l.name }}</span>
            <i class="pi pi-arrow-right"></i>
          </a>
        </div>
        <ng-template #none><div class="pub-card pub-empty" *ngIf="!loading()">Todavía no hay ligas con sitio público.</div></ng-template>
      </main>
    </div>
  `,
  styleUrls: ['../../public.scss'],
  styles: [
    `
      .hero { background: linear-gradient(135deg, #14532d, #1f7a4d 55%, #22a06b); color: #fff; padding: 64px 0 56px; border-bottom: 5px solid #f5b301; }
      .hero__tag { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(255,255,255,.16); font-weight: 700; font-size: 13px; }
      .hero h1 { margin: 14px 0 10px; font-size: clamp(28px, 5vw, 46px); line-height: 1.1; letter-spacing: -0.02em; max-width: 20ch; }
      .hero p { margin: 0; max-width: 56ch; opacity: .9; font-size: 18px; }
      .hero__actions { display: flex; gap: 10px; margin-top: 24px; }
      .hero__login { background: #fff; color: #14532d; }
      .hero__theme { width: 44px; height: 44px; border-radius: 50%; border: 0; background: rgba(255,255,255,.16); color: #fff; cursor: pointer; }
      .main { padding-top: 28px; padding-bottom: 48px; }
      .leagues { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
      .league { display: flex; align-items: center; gap: 14px; padding: 16px; color: var(--text); text-decoration: none; border-left: 5px solid var(--league); }
      .league:hover { box-shadow: 0 10px 24px rgba(0,0,0,.08); }
      .league__logo { width: 48px; height: 48px; object-fit: contain; border-radius: 10px; background: #fff; }
      .league__name { flex: 1; font-weight: 700; font-size: 17px; }
      .league .pi { color: var(--muted); }
    `,
  ],
})
export class LandingComponent implements OnInit {
  private readonly api = inject(PublicApi);
  private readonly title = inject(Title);
  readonly league = inject(PublicLeagueService);

  leagues = signal<Pick<PublicLeague, 'name' | 'slug' | 'logo_url' | 'primary_color'>[]>([]);
  loading = signal(true);

  ngOnInit(): void {
    this.title.setTitle('Torneos deportivos');
    this.api.leagues().subscribe({
      next: (res) => {
        this.leagues.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
