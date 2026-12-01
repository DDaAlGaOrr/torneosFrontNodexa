import { NgIf } from '@angular/common';
import { Component, Input } from '@angular/core';
import { badgeText, contrastText } from '../public-format';

/** Escudo del equipo: su logo o un círculo de su color con las iniciales */
@Component({
  standalone: true,
  selector: 'app-team-badge',
  imports: [NgIf],
  template: `
    <img *ngIf="logo; else initialsBadge" class="badge badge--img" [src]="logo" [alt]="name" [style.width.px]="size" [style.height.px]="size" />
    <ng-template #initialsBadge>
      <span class="badge" [style.background]="color || '#9ca3af'" [style.color]="textColor"
        [style.width.px]="size" [style.height.px]="size" [style.font-size.px]="size * 0.34" aria-hidden="true">{{ initials }}</span>
    </ng-template>
  `,
  styles: [
    `
      :host { display: inline-flex; flex: none; }
      .badge { display: inline-grid; place-items: center; border-radius: 50%; font-weight: 800; letter-spacing: 0.02em; }
      .badge--img { object-fit: contain; background: #fff; border: 1px solid var(--line, #e5e7eb); }
    `,
  ],
})
export class TeamBadgeComponent {
  @Input() name: string | null = null;
  @Input() short: string | null = null;
  @Input() color: string | null = null;
  @Input() logo: string | null = null;
  @Input() size = 28;

  get initials(): string {
    return badgeText(this.name, this.short);
  }
  get textColor(): string {
    return contrastText(this.color);
  }
}
