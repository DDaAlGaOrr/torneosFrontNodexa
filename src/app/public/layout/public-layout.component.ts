import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { contrastText } from '../public-format';
import { PublicLeagueService } from '../public-league.service';
import { ShareButtonComponent } from '../components/share-button.component';

/** Marco del sitio público de una liga: encabezado con sus colores, menú, búsqueda, tema y pie */
@Component({
  standalone: true,
  selector: 'app-public-layout',
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, ShareButtonComponent],
  templateUrl: './public-layout.component.html',
  styleUrls: ['./public-layout.component.scss', '../public.scss'],
})
export class PublicLayoutComponent implements OnChanges {
  /** Dirección pública de la liga (/:slug) */
  @Input() slug = '';

  readonly league = inject(PublicLeagueService);
  private readonly router = inject(Router);

  menuOpen = signal(false);
  searchOpen = signal(false);
  query = '';
  loadError = signal(false);

  info = computed(() => this.league.home()?.league ?? null);
  tournaments = computed(() => this.league.home()?.tournaments ?? []);
  brandText = computed(() => contrastText(this.info()?.primary_color));
  year = new Date().getFullYear();

  constructor() {
    // Al navegar se cierran el menú móvil y la búsqueda, y se vuelve arriba
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen.set(false);
      this.searchOpen.set(false);
      window.scrollTo({ top: 0 });
    });
  }

  ngOnChanges(): void {
    const slug = (this.slug || '').toLowerCase();
    this.loadError.set(false);
    this.league.load(slug).subscribe({
      next: () => this.league.setTitle(),
      error: () => this.loadError.set(true),
    });
  }

  search(): void {
    const q = this.query.trim();
    if (q.length < 2) return;
    this.router.navigate(['/', this.league.slug(), 'buscar'], { queryParams: { q } });
    this.query = '';
  }
}
