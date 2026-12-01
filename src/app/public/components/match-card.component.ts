import { NgIf } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicMatch } from '../../core/api/public.api';
import { PUBLIC_MATCH_STATUS, dayLabel, timeLabel } from '../public-format';
import { TeamBadgeComponent } from './team-badge.component';

/** Tarjeta de partido del sitio público: equipos, marcador, estatus, fecha y cancha */
@Component({
  standalone: true,
  selector: 'app-pub-match',
  imports: [NgIf, RouterLink, TeamBadgeComponent],
  templateUrl: './match-card.component.html',
  styleUrls: ['./match-card.component.scss'],
})
export class MatchCardComponent {
  @Input({ required: true }) match!: PublicMatch;
  @Input({ required: true }) slug!: string;
  /** Mostrar el nombre del torneo (portada, ficha de equipo) */
  @Input() showTournament = false;
  /** Mostrar la jornada (portada, ficha de equipo) */
  @Input() showRound = true;

  get m(): PublicMatch {
    return this.match;
  }
  get played(): boolean {
    return this.m.status === 'finished' || this.m.status === 'in_progress';
  }
  get statusLabel(): string {
    return PUBLIC_MATCH_STATUS[this.m.status];
  }
  get day(): string {
    return dayLabel(this.m.scheduled_local);
  }
  get time(): string {
    return timeLabel(this.m.scheduled_local);
  }
  winner(side: 'home' | 'away'): boolean {
    const id = side === 'home' ? this.m.home_team_id : this.m.away_team_id;
    return this.m.status === 'finished' && !!id && this.m.winner_team_id === id;
  }
  loser(side: 'home' | 'away'): boolean {
    return this.m.status === 'finished' && !!this.m.winner_team_id && !this.winner(side);
  }
}
