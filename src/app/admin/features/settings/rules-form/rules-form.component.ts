import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { TIEBREAKER_LABELS, Tiebreaker, TournamentRules } from '../../../../core/api/tournaments.api';

interface TiebreakerItem {
  key: Tiebreaker;
  label: string;
  enabled: boolean;
}

/**
 * Formulario de reglas de competición (puntos, duración, sanciones, fair play y desempates).
 * Lo usan la configuración del torneo y la de la liga. Emite una copia nueva en cada cambio.
 */
@Component({
  standalone: true,
  selector: 'app-rules-form',
  imports: [CommonModule, FormsModule, InputNumberModule, ButtonModule, TooltipModule],
  templateUrl: './rules-form.component.html',
  styleUrls: ['../../../../styles/crud.scss', './rules-form.component.scss'],
})
export class RulesFormComponent implements OnChanges {
  @Input({ required: true }) rules!: TournamentRules;
  @Input() tiebreakerOptions: Tiebreaker[] = Object.keys(TIEBREAKER_LABELS) as Tiebreaker[];
  @Input() disabled = false;
  @Output() rulesChange = new EventEmitter<TournamentRules>();

  model!: TournamentRules;
  tiebreakers: TiebreakerItem[] = [];

  ngOnChanges(): void {
    this.model = JSON.parse(JSON.stringify(this.rules));
    const active = this.model.tiebreakers;
    const rest = this.tiebreakerOptions.filter((t) => !active.includes(t));
    this.tiebreakers = [
      ...active.map((key) => ({ key, label: TIEBREAKER_LABELS[key], enabled: true })),
      ...rest.map((key) => ({ key, label: TIEBREAKER_LABELS[key], enabled: false })),
    ];
  }

  /** Errores que impiden guardar (la API valida lo mismo) */
  get errors(): string[] {
    const e: string[] = [];
    const p = this.model.points;
    if ([p.win, p.draw, p.loss].some((v) => v === null || v === undefined)) e.push('Escribe los puntos de victoria, empate y derrota.');
    else if (p.win < p.draw || p.draw < p.loss) e.push('La victoria debe dar al menos los puntos del empate, y el empate al menos los de la derrota.');
    if (!this.tiebreakers.some((t) => t.enabled)) e.push('Deja al menos un criterio de desempate.');
    if (!this.model.match_duration_minutes) e.push('La duración del partido debe ser mayor a 0.');
    return e;
  }

  emit(): void {
    this.model.tiebreakers = this.tiebreakers.filter((t) => t.enabled).map((t) => t.key);
    this.rulesChange.emit(JSON.parse(JSON.stringify(this.model)));
  }

  move(index: number, delta: -1 | 1): void {
    const target = index + delta;
    if (target < 0 || target >= this.tiebreakers.length) return;
    const list = [...this.tiebreakers];
    [list[index], list[target]] = [list[target], list[index]];
    this.tiebreakers = list;
    this.emit();
  }

  toggle(item: TiebreakerItem): void {
    item.enabled = !item.enabled;
    // Los activos siempre van arriba, en el orden en que se aplican
    this.tiebreakers = [...this.tiebreakers.filter((t) => t.enabled), ...this.tiebreakers.filter((t) => !t.enabled)];
    this.emit();
  }

  activePosition(item: TiebreakerItem): number {
    return this.tiebreakers.filter((t) => t.enabled).indexOf(item) + 1;
  }
}
