import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, inject, numberAttribute, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicApi, PublicPlayer } from '../../../core/api/public.api';
import { ShareButtonComponent } from '../../components/share-button.component';
import { contrastText, dayLabel } from '../../public-format';
import { PublicLeagueService } from '../../public-league.service';

const EVENT_TEXT: Record<string, { icon: string; label: string }> = {
  goal: { icon: '⚽', label: 'Gol' },
  own_goal: { icon: '⚽', label: 'Autogol' },
  yellow_card: { icon: '🟨', label: 'Amarilla' },
  red_card: { icon: '🟥', label: 'Roja' },
};

/** /:slug/jugador/:playerId — ficha pública del jugador */
@Component({
  standalone: true,
  selector: 'app-public-player',
  imports: [CommonModule, RouterLink, ShareButtonComponent],
  templateUrl: './public-player.component.html',
  styleUrls: ['../../public.scss', './public-player.component.scss'],
})
export class PublicPlayerComponent implements OnChanges {
  @Input({ transform: numberAttribute }) playerId!: number;

  private readonly api = inject(PublicApi);
  readonly league = inject(PublicLeagueService);

  slug = this.league.slug;
  data = signal<PublicPlayer | null>(null);
  error = signal('');
  readonly dayLabel = dayLabel;
  readonly contrast = contrastText;

  ngOnChanges(): void {
    this.data.set(null);
    this.error.set('');
    this.api.player(this.slug(), this.playerId).subscribe({
      next: (res) => {
        this.data.set(res.data);
        this.league.setTitle(res.data.player.name);
      },
      error: () => this.error.set('No encontramos a este jugador.'),
    });
  }

  eventText(type: string, asAssist: boolean): { icon: string; label: string } {
    return asAssist ? { icon: '🅰️', label: 'Asistencia' } : EVENT_TEXT[type] ?? { icon: '•', label: type };
  }
}
