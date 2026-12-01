import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CheckboxModule } from 'primeng/checkbox';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-error';
import { News, NewsApi, NewsPayload, NewsStatus } from '../../../core/api/news.api';
import { OrganizationApi } from '../../../core/api/organization.api';
import { Tournament, TournamentsApi } from '../../../core/api/tournaments.api';
import { CRUD_UI } from '../../../core/ui/crud-ui';
import { notBlank } from '../../../core/ui/validators';

const URL_RE = /^https?:\/\/\S+$/i;

/** /admin/noticias — noticias que se publican en el sitio público de la liga */
@Component({
  standalone: true,
  selector: 'app-news',
  imports: [CommonModule, ReactiveFormsModule, ...CRUD_UI, DropdownModule, CheckboxModule, InputTextareaModule],
  providers: [MessageService, ConfirmationService],
  templateUrl: './news.component.html',
  styleUrls: ['../../../styles/crud.scss', './news.component.scss'],
})
export class NewsComponent implements OnInit {
  private readonly api = inject(NewsApi);
  private readonly tournamentsApi = inject(TournamentsApi);
  private readonly orgApi = inject(OrganizationApi);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  items = signal<News[]>([]);
  tournaments = signal<Tournament[]>([]);
  slug = signal<string | null>(null);
  loading = signal(true);
  saving = signal(false);
  error = signal('');

  dialogVisible = false;
  editing = signal<News | null>(null);
  formError = signal('');

  // news: title varchar(200), summary varchar(300), body text (máx. 20,000), image_url varchar(500)
  form = this.fb.group({
    title: this.fb.nonNullable.control('', [Validators.required, notBlank, Validators.minLength(3), Validators.maxLength(200)]),
    summary: this.fb.nonNullable.control('', [Validators.maxLength(300)]),
    body: this.fb.nonNullable.control('', [Validators.required, notBlank, Validators.maxLength(20000)]),
    image_url: this.fb.nonNullable.control('', [Validators.maxLength(500), Validators.pattern(URL_RE)]),
    tournament_id: this.fb.control<number | null>(null),
    pinned: this.fb.nonNullable.control(false),
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    forkJoin({ news: this.api.list(), tournaments: this.tournamentsApi.list(), org: this.orgApi.get() }).subscribe({
      next: (res) => {
        this.items.set(res.news.data);
        this.tournaments.set(res.tournaments.data.filter((t) => t.status !== 'archived'));
        this.slug.set(res.org.data.public_enabled ? res.org.data.slug : null);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'No se pudieron cargar las noticias'));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.form.reset({ title: '', summary: '', body: '', image_url: '', tournament_id: null, pinned: false });
    this.dialogVisible = true;
  }

  openEdit(n: News): void {
    this.editing.set(n);
    this.formError.set('');
    this.form.reset({
      title: n.title, summary: n.summary ?? '', body: n.body, image_url: n.image_url ?? '', tournament_id: n.tournament_id, pinned: n.pinned,
    });
    this.dialogVisible = true;
  }

  fieldInvalid(name: string): boolean {
    const c = this.form.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  private payload(status: NewsStatus): NewsPayload {
    const v = this.form.getRawValue();
    return {
      title: v.title.trim(), summary: v.summary.trim(), body: v.body.trim(), image_url: v.image_url.trim(),
      tournament_id: v.tournament_id, pinned: v.pinned, status,
    };
  }

  save(status: NewsStatus): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const current = this.editing();
    const body = this.payload(status);
    this.saving.set(true);
    const request = current ? this.api.update(current.id, body) : this.api.create(body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogVisible = false;
        this.toast.add({ severity: 'success', summary: status === 'published' ? 'Noticia publicada' : 'Borrador guardado', detail: body.title });
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(err));
      },
    });
  }

  /** Publicar / retirar desde la tabla sin abrir el formulario */
  togglePublish(n: News): void {
    const status: NewsStatus = n.status === 'published' ? 'draft' : 'published';
    const body: NewsPayload = {
      title: n.title, summary: n.summary ?? '', body: n.body, image_url: n.image_url ?? '', tournament_id: n.tournament_id, pinned: n.pinned, status,
    };
    this.api.update(n.id, body).subscribe({
      next: () => {
        this.toast.add({ severity: 'success', summary: status === 'published' ? 'Noticia publicada' : 'Noticia retirada del sitio', detail: n.title });
        this.load();
      },
      error: (err) => this.toast.add({ severity: 'error', summary: 'No se pudo cambiar', detail: apiErrorMessage(err), life: 7000 }),
    });
  }

  remove(n: News): void {
    this.confirm.confirm({
      header: 'Eliminar noticia',
      message: `¿Eliminar "${n.title}"? Esta acción no se puede deshacer.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () =>
        this.api.remove(n.id).subscribe({
          next: () => {
            this.toast.add({ severity: 'success', summary: 'Noticia eliminada' });
            this.load();
          },
          error: (err) => this.toast.add({ severity: 'error', summary: 'No se pudo eliminar', detail: apiErrorMessage(err), life: 7000 }),
        }),
    });
  }

  publicLink(n: News): string | null {
    return this.slug() && n.status === 'published' ? `/${this.slug()}/noticias/${n.id}` : null;
  }
}
