import { NgIf } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output } from '@angular/core';

/**
 * Ventana emergente del sitio público: cabecera azul marino (contenido proyectado en [modal-head])
 * y cuerpo con desplazamiento. Se cierra con la X, con Escape o tocando fuera.
 */
@Component({
  standalone: true,
  selector: 'app-pub-modal',
  imports: [NgIf],
  template: `
    <div class="overlay" (click)="close.emit()">
      <section class="box" role="dialog" aria-modal="true" [attr.aria-label]="label" (click)="$event.stopPropagation()" [style.max-width.px]="width">
        <header class="head">
          <div class="head__content"><ng-content select="[modal-head]" /></div>
          <button type="button" class="head__close" aria-label="Cerrar" (click)="close.emit()"><i class="pi pi-times"></i></button>
        </header>
        <div class="body"><ng-content /></div>
      </section>
    </div>
  `,
  styles: [
    `
      .overlay { position: fixed; inset: 0; z-index: 90; display: grid; place-items: center; padding: 16px; background: rgba(6, 12, 28, 0.62); backdrop-filter: blur(2px); animation: fade 0.15s ease-out; }
      .box { width: 100%; max-height: calc(100vh - 32px); display: flex; flex-direction: column; overflow: hidden; border-radius: 16px; background: var(--surface); color: var(--text); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35); animation: rise 0.2s ease-out; }
      .head { display: flex; align-items: flex-start; gap: 12px; padding: 16px 18px; background: linear-gradient(135deg, var(--navy), var(--navy-2)); color: #fff; }
      .head__content { flex: 1; min-width: 0; }
      .head__close { flex: none; width: 34px; height: 34px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, 0.12); color: #fff; cursor: pointer; }
      .head__close:hover { background: rgba(255, 255, 255, 0.24); }
      .body { overflow-y: auto; }
      @keyframes fade { from { opacity: 0; } }
      @keyframes rise { from { transform: translateY(12px); opacity: 0; } }
      @media (prefers-reduced-motion: reduce) { .overlay, .box { animation: none; } }
    `,
  ],
})
export class PubModalComponent implements OnInit, OnDestroy {
  @Input() label = '';
  @Input() width = 620;
  @Output() close = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }

  // Mientras está abierta, la página de fondo no se desplaza
  ngOnInit(): void {
    document.body.style.overflow = 'hidden';
  }
  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }
}
