import { NgIf } from '@angular/common';
import { Component, ElementRef, HostListener, Input, inject, signal } from '@angular/core';
import { toDataURL } from 'qrcode';

/**
 * Botón "Compartir": usa el menú nativo del teléfono si existe y además ofrece copiar el enlace,
 * WhatsApp, Facebook y un código QR (para imprimir en la cancha o proyectar).
 */
@Component({
  standalone: true,
  selector: 'app-share',
  imports: [NgIf],
  templateUrl: './share-button.component.html',
  styleUrls: ['./share-button.component.scss'],
})
export class ShareButtonComponent {
  /** Texto que acompaña al enlace */
  @Input() text = '';
  /** Por defecto, la página actual */
  @Input() url: string | null = null;
  @Input() compact = false;

  private readonly host = inject(ElementRef<HTMLElement>);

  open = signal(false);
  qrVisible = signal(false);
  qrData = signal<string | null>(null);
  copied = signal(false);

  readonly canNativeShare = typeof navigator !== 'undefined' && !!navigator.share;

  get link(): string {
    return this.url ?? window.location.href;
  }
  get whatsapp(): string {
    return `https://wa.me/?text=${encodeURIComponent(`${this.text} ${this.link}`.trim())}`;
  }
  get facebook(): string {
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(this.link)}`;
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
    this.qrVisible.set(false);
  }

  toggle(): void {
    this.open.update((v) => !v);
  }

  nativeShare(): void {
    this.open.set(false);
    navigator.share?.({ title: document.title, text: this.text, url: this.link }).catch(() => undefined);
  }

  copy(): void {
    navigator.clipboard?.writeText(this.link).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    });
  }

  showQr(): void {
    this.open.set(false);
    this.qrVisible.set(true);
    toDataURL(this.link, { width: 320, margin: 1, errorCorrectionLevel: 'M' })
      .then((data) => this.qrData.set(data))
      .catch(() => this.qrData.set(null));
  }
}
