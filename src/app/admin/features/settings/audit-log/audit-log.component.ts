import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CalendarModule } from 'primeng/calendar';
import { DropdownModule } from 'primeng/dropdown';
import { TableLazyLoadEvent } from 'primeng/table';
import { apiErrorMessage } from '../../../../core/api/api-error';
import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditApi, AuditFacets, AuditLog } from '../../../../core/api/audit.api';
import { CRUD_UI } from '../../../../core/ui/crud-ui';

const ROLE_LABELS: Record<string, string> = { admin: 'Administrador', referee: 'Árbitro', coach: 'Entrenador', superadmin: 'Superadmin' };

/** Campo -> etiqueta legible para el detalle de cambios */
const FIELD_LABELS: Record<string, string> = {
  status: 'Estatus', score_home: 'Goles local', score_away: 'Goles visitante', penalties_home: 'Penales local',
  penalties_away: 'Penales visitante', scheduled_at: 'Fecha', field_id: 'Cancha', round_id: 'Jornada', name: 'Nombre',
  title: 'Título', pinned: 'Fijada', role: 'Rol', user_id: 'Usuario', event_type: 'Incidencia', minute: 'Minuto',
  player_id: 'Jugador', team_id: 'Equipo', rules_config: 'Reglas', slug: 'Dirección pública', logo_url: 'Logo',
  winner_team_id: 'Ganador', new_role: 'Rol nuevo', old_role: 'Rol anterior',
};

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** /admin/bitacora — quién cambió qué y cuándo */
@Component({
  standalone: true,
  selector: 'app-audit-log',
  imports: [CommonModule, FormsModule, ...CRUD_UI, DropdownModule, CalendarModule],
  templateUrl: './audit-log.component.html',
  styleUrls: ['../../../../styles/crud.scss', './audit-log.component.scss'],
})
export class AuditLogComponent implements OnInit {
  private readonly api = inject(AuditApi);

  items = signal<AuditLog[]>([]);
  total = signal(0);
  loading = signal(true);
  error = signal('');
  facets = signal<AuditFacets>({ actions: [], users: [] });

  // Filtros
  action: string | null = null;
  userId: number | null = null;
  range: Date[] | null = null;
  rows = 25;
  first = 0;

  actionOptions = signal<{ value: string; label: string }[]>([]);
  userOptions = signal<{ value: number; label: string }[]>([]);

  ngOnInit(): void {
    this.api.facets().subscribe({
      next: (res) => {
        this.facets.set(res.data);
        this.actionOptions.set(res.data.actions.map((a) => ({ value: a.action, label: `${this.actionLabel(a.action)} (${a.total})` })));
        this.userOptions.set(res.data.users.map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role] ?? u.role}` })));
      },
    });
  }

  /** p-table en modo lazy: cada página se pide a la API */
  onLazyLoad(event: TableLazyLoadEvent): void {
    this.first = event.first ?? 0;
    this.rows = event.rows ?? this.rows;
    this.fetch();
  }

  applyFilters(): void {
    this.first = 0;
    this.fetch();
  }

  clearFilters(): void {
    this.action = null;
    this.userId = null;
    this.range = null;
    this.applyFilters();
  }

  fetch(): void {
    const [from, to] = this.range ?? [];
    this.loading.set(true);
    this.api
      .list({
        action: this.action,
        user_id: this.userId,
        date_from: from ? isoDate(from) : null,
        date_to: to ? isoDate(to) : from ? isoDate(from) : null,
        limit: this.rows,
        offset: this.first,
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.data.items);
          this.total.set(res.data.total);
          this.error.set('');
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(apiErrorMessage(err, 'No se pudo cargar la bitácora'));
          this.loading.set(false);
        },
      });
  }

  actionLabel(action: string): string {
    return AUDIT_ACTION_LABELS[action] ?? action;
  }
  entityLabel(type: string): string {
    return AUDIT_ENTITY_LABELS[type] ?? type;
  }
  roleLabel(role: string): string {
    return ROLE_LABELS[role] ?? role;
  }

  /** Cambios campo por campo (antes → después) para el detalle */
  changes(log: AuditLog): { field: string; before: string; after: string }[] {
    const before = (log.old_values && typeof log.old_values === 'object' ? log.old_values : {}) as Record<string, unknown>;
    const after = (log.new_values && typeof log.new_values === 'object' ? log.new_values : {}) as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    const show = (v: unknown) => (v === undefined ? '' : v === null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
    return keys
      .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]) || !(k in before))
      .map((k) => ({ field: FIELD_LABELS[k] ?? k, before: show(before[k]), after: show(after[k]) }));
  }
}
