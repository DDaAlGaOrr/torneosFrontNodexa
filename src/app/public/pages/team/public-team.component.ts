import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, computed, inject, numberAttribute, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicApi, PublicTeam } from '../../../core/api/public.api';
import { MatchCardComponent } from '../../components/match-card.component';
import { ShareButtonComponent } from '../../components/share-button.component';
import { TeamBadgeComponent } from '../../components/team-badge.component';
import { PublicLeagueService } from '../../public-league.service';

/** /:slug/equipo/:teamId — ficha pública del equipo */
@Component({
  standalone: true,
  selector: 'app-public-team',
  imports: [CommonModule, RouterLink, TeamBadgeComponent, MatchCardComponent, ShareButtonComponent],
  templateUrl: './public-team.component.html',
  styleUrls: ['../../public.scss', './public-team.component.scss'],
})
export class PublicTeamComponent implements OnChanges {
  @Input({ transform: numberAttribute }) teamId!: number;

  private readonly api = inject(PublicApi);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  data = signal<PublicTeam | null>(null);
  error = signal('');

  upcoming = computed(() => (this.data()?.matches ?? []).filter((m) => m.status === 'scheduled' || m.status === 'in_progress' || m.status === 'postponed'));
  played = computed(() => (this.data()?.matches ?? []).filter((m) => m.status === 'finished').reverse());
  totals = computed(() =>
    (this.data()?.totals ?? []).reduce(
      (acc, t) => ({ PJ: acc.PJ + t.PJ, PG: acc.PG + t.PG, PE: acc.PE + t.PE, PP: acc.PP + t.PP, GF: acc.GF + t.GF, GC: acc.GC + t.GC }),
      { PJ: 0, PG: 0, PE: 0, PP: 0, GF: 0, GC: 0 },
    ),
  );

  ngOnChanges(): void {
    this.data.set(null);
    this.error.set('');
    this.api.team(this.slug(), this.teamId).subscribe({
      next: (res) => {
        this.data.set(res.data);
        this.league.setTitle(res.data.team.name);
      },
      error: () => this.error.set('No encontramos este equipo.'),
    });
  }
}
