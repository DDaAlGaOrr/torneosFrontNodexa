import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { PublicTournament } from '../../../core/api/public.api';
import { MatchRowComponent } from '../../components/match-row.component';
import { PUBLIC_TOURNAMENT_STATUS, dayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

const FORMAT_LABEL: Record<PublicTournament['format'], string> = {
  bracket: 'Eliminación directa',
  groups_knockout: 'Grupos + eliminatoria',
  league: 'Liga',
  mixed: 'Mixto',
};

/** /:slug — portada de la liga: en vivo, torneos, próximos partidos, resultados y noticias */
@Component({
  standalone: true,
  selector: 'app-league-home',
  imports: [CommonModule, RouterLink, MatchRowComponent],
  templateUrl: './league-home.component.html',
  styleUrls: ['../../public.scss', './league-home.component.scss'],
})
export class LeagueHomeComponent implements OnInit {
  readonly league = inject(PublicLeagueService);
  private readonly destroyRef = inject(DestroyRef);

  home = this.league.home;
  slug = this.league.slug;
  active = computed(() => (this.home()?.tournaments ?? []).filter((t) => t.status !== 'finished'));
  finished = computed(() => (this.home()?.tournaments ?? []).filter((t) => t.status === 'finished'));
  several = computed(() => (this.home()?.tournaments.length ?? 0) > 1);

  readonly statusLabel = PUBLIC_TOURNAMENT_STATUS;
  readonly dayLabel = dayLabel;

  ngOnInit(): void {
    this.league.setTitle();
    // Goles, resultados, calendario o noticias nuevas: se recarga la portada (agrupando avisos seguidos)
    this.league.changes$
      .pipe(debounceTime(800), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.league.load(this.slug()).subscribe());
  }

  progress(t: PublicTournament): number {
    return t.matches_total ? Math.round((t.matches_finished / t.matches_total) * 100) : 0;
  }

  formatLabel(t: PublicTournament): string {
    return FORMAT_LABEL[t.format];
  }
}
