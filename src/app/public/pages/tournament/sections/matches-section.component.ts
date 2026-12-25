import { NgFor, NgIf } from '@angular/common';
import { Component, Input, OnChanges, computed, signal } from '@angular/core';
import { PublicMatch } from '../../../../core/api/public.api';
import { MatchRowComponent } from '../../../components/match-row.component';
import { longDayLabel } from '../../../public-format';

interface RoundGroup {
  key: string;
  name: string;
  matches: PublicMatch[];
}

/** Partidos y resultados: selector de jornada y lista por día */
@Component({
  standalone: true,
  selector: 'app-matches-section',
  imports: [NgIf, NgFor, MatchRowComponent],
  template: `
    <div class="pub-head">
      <div>
        <h2>Partidos y resultados</h2>
        <p>Elige una jornada o toca un partido para ver sus goles y tarjetas.</p>
      </div>
    </div>

    <div class="pub-card pub-empty" *ngIf="!rounds().length">El calendario todavía no está listo.</div>

    <ng-container *ngIf="rounds().length">
      <div class="pub-chips" role="tablist" aria-label="Jornadas">
        <button type="button" role="tab" [class.active]="roundKey() === 'all'" [attr.aria-selected]="roundKey() === 'all'" (click)="roundKey.set('all')">
          Todas
        </button>
        <button type="button" role="tab" *ngFor="let r of rounds()" [class.active]="current() === r.key" [attr.aria-selected]="current() === r.key"
          (click)="roundKey.set(r.key)">{{ r.name }}</button>
      </div>

      <div class="days">
        <section *ngFor="let day of days()" class="day">
          <h3 class="day__title"><i class="pi pi-calendar"></i> {{ day.label }}</h3>
          <div class="pub-card day__list">
            <app-match-row *ngFor="let m of day.list; trackBy: trackMatch" [match]="m" />
          </div>
        </section>
      </div>
    </ng-container>
  `,
  styleUrls: ['../../../public.scss'],
  styles: [
    `
      .days { display: flex; flex-direction: column; gap: 22px; }
      .day__title { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 12.5px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
      .day__title .pi { color: var(--accent-text); font-size: 13px; }
      .day__list { overflow: hidden; }
    `,
  ],
})
export class MatchesSectionComponent implements OnChanges {
  @Input({ required: true }) matches: PublicMatch[] = [];

  /** 'all', la clave de una jornada o null (= la jornada en curso) */
  roundKey = signal<string | null>(null);
  private list = signal<PublicMatch[]>([]);

  rounds = computed<RoundGroup[]>(() => {
    const map = new Map<string, RoundGroup>();
    for (const m of this.list()) {
      const key = String(m.round_id);
      if (!map.has(key)) map.set(key, { key, name: m.round_name, matches: [] });
      map.get(key)!.matches.push(m);
    }
    return Array.from(map.values());
  });

  /** Jornada visible: la elegida o la primera con partidos por jugar */
  current = computed(() => {
    const chosen = this.roundKey();
    if (chosen) return chosen;
    const list = this.rounds();
    const pending = list.find((r) => r.matches.some((m) => m.status === 'scheduled' || m.status === 'in_progress'));
    return (pending ?? list[list.length - 1])?.key ?? 'all';
  });

  days = computed(() => {
    const key = this.current();
    const matches = key === 'all' ? this.list() : this.rounds().find((r) => r.key === key)?.matches ?? [];
    const sorted = [...matches].sort((a, b) => (a.scheduled_local ?? '9999').localeCompare(b.scheduled_local ?? '9999') || a.id - b.id);
    const days = new Map<string, PublicMatch[]>();
    for (const m of sorted) {
      const d = m.scheduled_local?.slice(0, 10) ?? 'pendiente';
      if (!days.has(d)) days.set(d, []);
      days.get(d)!.push(m);
    }
    return Array.from(days.entries()).map(([day, list]) => ({
      day,
      label: day === 'pendiente' ? 'Por programar' : longDayLabel(`${day} 00:00`),
      list,
    }));
  });

  ngOnChanges(): void {
    this.list.set(this.matches ?? []);
  }

  trackMatch = (_: number, m: PublicMatch) => m.id;
}
