import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TabViewModule } from 'primeng/tabview';
import { apiErrorMessage } from '../../../../core/api/api-error';
import { Organization, OrganizationApi, OrganizationPayload } from '../../../../core/api/organization.api';
import { TournamentRules } from '../../../../core/api/tournaments.api';
import { CRUD_UI } from '../../../../core/ui/crud-ui';
import { RulesFormComponent } from '../rules-form/rules-form.component';

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const URL_RE = /^https?:\/\/\S+$/i;

interface LeagueForm {
  name: string;
  slug: string;
  logo_url: string;
  primary_color: string;
  secondary_color: string;
  public_enabled: boolean;
  about: string;
  contact_email: string;
  contact_phone: string;
  facebook_url: string;
  instagram_url: string;
  website_url: string;
}

/** /admin/liga — datos de la liga, sitio público y reglas por defecto */
@Component({
  standalone: true,
  selector: 'app-league-settings',
  imports: [CommonModule, FormsModule, ...CRUD_UI, TabViewModule, InputSwitchModule, InputTextareaModule, RadioButtonModule, RulesFormComponent],
  providers: [MessageService],
  templateUrl: './league-settings.component.html',
  styleUrls: ['../../../../styles/crud.scss', '../settings.scss', './league-settings.component.scss'],
})
export class LeagueSettingsComponent implements OnInit {
  private readonly api = inject(OrganizationApi);
  private readonly toast = inject(MessageService);

  org = signal<Organization | null>(null);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  formError = signal('');

  /** Copia editable (todo en texto; los vacíos se mandan como null) */
  form: LeagueForm = {
    name: '', slug: '', logo_url: '', primary_color: '#1f7a4d', secondary_color: '#f5b301', public_enabled: true,
    about: '', contact_email: '', contact_phone: '', facebook_url: '', instagram_url: '', website_url: '',
  };
  rulesMode: 'system' | 'own' = 'system';
  rulesDraft: TournamentRules | null = null;

  readonly origin = window.location.origin;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.get().subscribe({
      next: (res) => {
        this.apply(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'No se pudo cargar la configuración'));
        this.loading.set(false);
      },
    });
  }

  private apply(o: Organization): void {
    this.org.set(o);
    this.form = {
      name: o.name, slug: o.slug ?? '', logo_url: o.logo_url ?? '', primary_color: o.primary_color, secondary_color: o.secondary_color,
      public_enabled: o.public_enabled, about: o.about, contact_email: o.contact_email, contact_phone: o.contact_phone,
      facebook_url: o.facebook_url, instagram_url: o.instagram_url, website_url: o.website_url,
    };
    this.rulesMode = o.rules_config ? 'own' : 'system';
    this.rulesDraft = JSON.parse(JSON.stringify(o.rules));
  }

  publicUrl(): string | null {
    return this.org()?.slug ? `${this.origin}/${this.org()!.slug}` : null;
  }

  onRulesModeChange(): void {
    const o = this.org();
    if (this.rulesMode === 'own' && o && !o.rules_config) this.rulesDraft = JSON.parse(JSON.stringify(o.default_rules));
  }

  /** Validación rápida antes de mandar (la API valida lo mismo) */
  private validate(): string | null {
    const f = this.form;
    if (f.name.trim().length < 3) return 'El nombre de la liga debe tener al menos 3 caracteres.';
    if (f.slug && !SLUG_RE.test(f.slug)) return 'La dirección pública solo admite minúsculas, números y guiones (3 a 50 caracteres).';
    if (f.public_enabled && !f.slug) return 'Para publicar el sitio necesitas una dirección pública.';
    if (!HEX_RE.test(f.primary_color) || !HEX_RE.test(f.secondary_color)) return 'Los colores deben tener el formato #RRGGBB.';
    for (const [key, label] of [['logo_url', 'logo'], ['facebook_url', 'Facebook'], ['instagram_url', 'Instagram'], ['website_url', 'sitio web']] as const) {
      const v = f[key].trim();
      if (v && !URL_RE.test(v)) return `El enlace de ${label} debe empezar con http:// o https://`;
    }
    if (this.rulesMode === 'own' && this.rulesDraft) {
      const p = this.rulesDraft.points;
      if (p.win < p.draw || p.draw < p.loss) return 'En las reglas, la victoria debe dar al menos los puntos del empate.';
      if (!this.rulesDraft.tiebreakers.length) return 'En las reglas, deja al menos un criterio de desempate.';
    }
    return null;
  }

  save(): void {
    const problem = this.validate();
    this.formError.set(problem ?? '');
    if (problem) return;
    const f = this.form;
    const body: OrganizationPayload = {
      ...f,
      name: f.name.trim(),
      slug: f.slug.trim() || null,
      logo_url: f.logo_url.trim() || null,
      rules_config: this.rulesMode === 'own' ? this.rulesDraft : null,
    };
    this.saving.set(true);
    this.api.update(body).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.apply(res.data);
        this.toast.add({ severity: 'success', summary: 'Configuración guardada' });
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(err));
      },
    });
  }

  copyUrl(): void {
    const url = this.publicUrl();
    if (!url) return;
    navigator.clipboard?.writeText(url).then(
      () => this.toast.add({ severity: 'success', summary: 'Enlace copiado', detail: url }),
      () => this.toast.add({ severity: 'warn', summary: 'No se pudo copiar', detail: url }),
    );
  }
}
