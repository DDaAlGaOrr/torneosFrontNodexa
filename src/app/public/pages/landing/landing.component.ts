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
    <div class="pub" [class.dark]="league.dark()" style="--brand: #2563eb; --brand2: #f5b301; --on-brand: #fff">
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
        <div class="pub-head"><div><h2>Ligas</h2><p>Elige tu liga para ver sus torneos.</p></div></div>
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
      .hero { background: radial-gradient(circle at 85% 15%, rgba(37, 99, 235, 0.45) 0, transparent 45%), linear-gradient(135deg, var(--navy), var(--navy-2)); color: #fff; padding: 72px 0 60px; }
      .hero__tag { display: inline-block; font-size: 12.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #8fb4ff; }
      .hero h1 { margin: 10px 0 12px; font-size: clamp(30px, 5vw, 50px); font-weight: 800; line-height: 1.06; letter-spacing: -0.03em; max-width: 18ch; }
      .hero p { margin: 0; max-width: 56ch; color: #d4def3; font-size: 18px; }
      .hero__actions { display: flex; gap: 10px; margin-top: 24px; }
      .hero__login { background: var(--brand); color: #fff; }
      .hero__theme { width: 40px; height: 40px; border-radius: 10px; border: 0; background: rgba(255,255,255,.1); color: #fff; cursor: pointer; }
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
