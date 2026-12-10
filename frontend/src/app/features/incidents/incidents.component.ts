import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, finalize } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { IncidentService } from '../../core/services/incident.service';
import { UserService } from '../../core/services/user.service';
import { Alert, Incident, IncidentFilters, IncidentStats, TimelineEntry, User } from '../../shared/models/incident.model';
import { InvGlyphComponent } from '../../shared/ui/inv-glyph.component';
import { formatAge, formatUtc, humanize } from '../../shared/ui/inv-format';
import { IncidentAlertPickerComponent } from './incident-alert-picker.component';

type IncidentStatus = Incident['status'];
type IncidentSeverity = Incident['severity'];

const STATUS_ORDER: IncidentStatus[] = ['new', 'under_investigation', 'contained', 'resolved'];
const SEVERITIES: IncidentSeverity[] = ['critical', 'high', 'medium', 'low', 'informational'];

const SORTS: Record<string, { sortBy: NonNullable<IncidentFilters['sortBy']>; sortOrder: 'asc' | 'desc' }> = {
  newest: { sortBy: 'createdAt', sortOrder: 'desc' },
  oldest: { sortBy: 'createdAt', sortOrder: 'asc' },
  updated: { sortBy: 'updatedAt', sortOrder: 'desc' },
  title: { sortBy: 'title', sortOrder: 'asc' },
};

interface MdPart { text: string; style: '' | 'b' | 'i' | 'c' }
interface MdBlock { kind: 'h' | 'li' | 'p'; parts: MdPart[] }

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [ReactiveFormsModule, MatDatepickerModule, MatNativeDateModule, InvGlyphComponent, IncidentAlertPickerComponent],
  templateUrl: './incidents.component.html',
  styleUrl: './incidents.component.scss',
})
export class IncidentsComponent implements OnInit {
  private incidentService = inject(IncidentService);
  private userService = inject(UserService);
  private auth = inject(AuthService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  readonly statusOrder = STATUS_ORDER;
  readonly severities = SEVERITIES;
  readonly pageSizes = [10, 25, 50, 100];
  readonly humanize = humanize;
  readonly formatUtc = formatUtc;
  readonly formatAge = formatAge;

  // ---- queue state
  incidents = signal<Incident[]>([]);
  isLoading = signal(false);
  totalIncidents = signal(0);
  pageSize = signal(25);
  currentPage = signal(1);
  stats = signal<IncidentStats | null>(null);

  // ---- detail state
  selectedId = signal<string | null>(null);
  detail = signal<Incident | null>(null);
  detailLoading = signal(false);
  detailMissing = signal(false);
  saving = signal(false);

  // notes / AI / alerts
  newNote = signal('');
  noteLoading = signal(false);
  aiLoading = signal(false);
  aiSourceOverride = signal<'ai' | 'template' | null>(null);
  resolutionDraft = signal<string | null>(null);
  addingAlerts = signal(false);
  alertsToAdd = signal<string[]>([]);

  // create flow
  creating = signal(false);
  createAlertIds = signal<string[]>([]);
  createForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(5000)]],
    severity: ['medium' as IncidentSeverity],
  });

  // assignees (admins can pick any active user; others: themselves or nobody)
  private users = signal<User[]>([]);

  filterForm: FormGroup = this.fb.group({
    search: [''],
    status: [''],
    severity: [''],
    assignedTo: [''],
    sort: ['newest'],
    startDate: [null],
    endDate: [null],
  });

  canManage = this.auth.isAnalyst;

  /** Incidents shown in the queue (client-side "unassigned" filter applies to the loaded page). */
  visible = computed(() => {
    const list = this.incidents();
    return this.filterForm.value.assignedTo === 'unassigned' ? list.filter(i => !i.assignedTo) : list;
  });

  groups = computed(() => {
    const list = this.visible();
    return STATUS_ORDER.map(status => ({ status, items: list.filter(i => i.status === status) })).filter(g => g.items.length);
  });

  /** Flat queue order (group order), used for j/k and the n / total pager. */
  order = computed(() => this.groups().flatMap(g => g.items));
  position = computed(() => this.order().findIndex(i => i._id === this.selectedId()));

  pageStart = computed(() => (this.totalIncidents() ? (this.currentPage() - 1) * this.pageSize() + 1 : 0));
  pageEnd = computed(() => Math.min(this.currentPage() * this.pageSize(), this.totalIncidents()));
  hasNextPage = computed(() => this.pageEnd() < this.totalIncidents());

  assignees = computed(() => {
    const me = this.auth.user();
    const list: { id: string; name: string }[] = [{ id: '', name: 'Unassigned' }];
    if (me) list.push({ id: me._id, name: `${me.name} (me)` });
    for (const u of this.users()) if (u._id !== me?._id) list.push({ id: u._id, name: u.name });
    const cur = this.detail()?.assignedTo;
    if (cur && typeof cur === 'object' && !list.some(a => a.id === cur._id)) list.push({ id: cur._id, name: cur.name });
    return list;
  });

  relatedAlerts = computed<Alert[]>(() => {
    const ids = this.detail()?.alertIds;
    return Array.isArray(ids) ? (ids.filter(a => typeof a === 'object') as Alert[]) : [];
  });
  relatedAlertIds = computed(() => this.relatedAlerts().map(a => a._id));

  notes = computed(() => this.entries('note_added').reverse());
  activity = computed(() => (this.detail()?.timeline ?? []).filter(t => t.action !== 'note_added').slice().reverse());

  /** Where the stored summary came from, derived from the timeline unless it was just generated. */
  aiSource = computed<'ai' | 'template' | null>(() => {
    const d = this.detail();
    if (!d?.aiSummary) return null;
    const override = this.aiSourceOverride();
    if (override) return override;
    const last = [...(d.timeline ?? [])].reverse().find(t => t.action === 'ai_summary_generated');
    return last?.details.startsWith('Template') ? 'template' : 'ai';
  });
  aiBlocks = computed(() => this.parseMarkdown(this.detail()?.aiSummary ?? ''));

  statLine = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      { n: s.total, label: 'total' },
      { n: s.byStatus?.['new'] || 0, label: 'new' },
      { n: s.byStatus?.['under_investigation'] || 0, label: 'investigating' },
      { n: s.byStatus?.['contained'] || 0, label: 'contained' },
      { n: s.bySeverity?.['critical'] || 0, label: 'critical' },
    ];
  });

  constructor() {
    this.filterForm.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => this.applyFilters());
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => this.onRouteId(p.get('id')));
  }

  ngOnInit() {
    this.loadIncidents();
    this.loadStats();
    if (this.auth.isAdmin()) {
      this.userService.getUsers({ limit: 100, isActive: true }).subscribe({
        next: res => this.users.set(res.data as unknown as User[]),
      });
    }
  }

  // ---- loading ----------------------------------------------------------

  loadIncidents(selectId?: string) {
    this.isLoading.set(true);
    const f = this.filterForm.value;
    const sort = SORTS[f.sort] ?? SORTS['newest'];
    const filters: IncidentFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: f.search || undefined,
      status: f.status || undefined,
      severity: f.severity || undefined,
      assignedTo: f.assignedTo === 'me' ? this.auth.user()?._id : undefined,
      startDate: f.startDate ? new Date(f.startDate).toISOString() : undefined,
      endDate: f.endDate ? this.endOfDay(f.endDate) : undefined,
      sortBy: sort.sortBy,
      sortOrder: sort.sortOrder,
    };

    this.incidentService.getIncidents(filters).pipe(finalize(() => this.isLoading.set(false))).subscribe({
      next: response => {
        this.incidents.set(response.data);
        this.totalIncidents.set(response.pagination.total);
        if (selectId) this.select(selectId);
        else this.ensureSelection();
      },
      error: () => {
        this.incidents.set([]);
        this.totalIncidents.set(0);
      },
    });
  }

  loadStats() {
    this.incidentService.getStats().subscribe({ next: data => this.stats.set(data) });
  }

  private loadDetail(id: string) {
    this.detailLoading.set(true);
    this.detailMissing.set(false);
    this.incidentService.getIncident(id).subscribe({
      next: inc => {
        if (this.selectedId() !== id) return;
        this.detail.set(inc);
        this.detailLoading.set(false);
      },
      error: () => {
        if (this.selectedId() !== id) return;
        this.detail.set(null);
        this.detailMissing.set(true);
        this.detailLoading.set(false);
      },
    });
  }

  private onRouteId(id: string | null) {
    if (id === this.selectedId()) return;
    this.selectedId.set(id);
    this.resetDetailDrafts();
    if (id) {
      this.creating.set(false);
      this.loadDetail(id);
    } else {
      this.detail.set(null);
      this.detailMissing.set(false);
      this.ensureSelection();
    }
  }

  private resetDetailDrafts() {
    this.newNote.set('');
    this.aiSourceOverride.set(null);
    this.resolutionDraft.set(null);
    this.addingAlerts.set(false);
    this.alertsToAdd.set([]);
  }

  /** Keep the URL pointing at an incident: default to the first one in the queue. */
  private ensureSelection() {
    if (this.selectedId() || this.creating()) return;
    const first = this.order()[0];
    if (first) this.select(first._id, true);
  }

  // ---- queue / filters ---------------------------------------------------

  select(id: string, replace = false) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { id }, queryParamsHandling: 'merge', replaceUrl: replace });
  }

  step(delta: number) {
    const order = this.order();
    if (!order.length) return;
    const i = this.position();
    const next = i < 0 ? 0 : Math.min(order.length - 1, Math.max(0, i + delta));
    if (next !== i) this.select(order[next]._id);
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadIncidents();
  }

  clearFilters() {
    this.filterForm.reset({ search: '', status: '', severity: '', assignedTo: '', sort: 'newest', startDate: null, endDate: null }, { emitEvent: false });
    this.applyFilters();
  }

  get filtersActive(): boolean {
    const f = this.filterForm.value;
    return !!(f.search || f.status || f.severity || f.assignedTo || f.startDate || f.endDate || f.sort !== 'newest');
  }

  setPage(delta: number) {
    this.currentPage.update(p => p + delta);
    this.loadIncidents();
  }

  setPageSize(size: number) {
    this.pageSize.set(+size);
    this.currentPage.set(1);
    this.loadIncidents();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, [contenteditable="true"], .cdk-overlay-container')) return;
    if (this.creating()) return;
    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.step(1);
    } else if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.step(-1);
    }
  }

  // ---- mutations -----------------------------------------------------------

  /** Replace the detail with a fresh server copy and mirror it into the queue. */
  private applyServerCopy(inc: Incident) {
    this.detail.set(inc);
    const listItem = { ...inc, alertIds: (inc.alertIds as (string | Alert)[]).map(a => (typeof a === 'string' ? a : a._id)) } as Incident;
    this.incidents.update(list => list.map(i => (i._id === inc._id ? listItem : i)));
  }

  setStatus(status: IncidentStatus) {
    const d = this.detail();
    if (!d || d.status === status || this.saving()) return;
    this.saving.set(true);
    this.incidentService.updateIncident(d._id, { status }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.loadStats();
        this.snackBar.open(`Status set to ${humanize(status).toLowerCase()}`, 'Dismiss', { duration: 3000 });
      },
    });
  }

  setAssignee(assigneeId: string) {
    const d = this.detail();
    if (!d || this.saving()) return;
    this.saving.set(true);
    const patch = { assignedTo: assigneeId || null } as unknown as Partial<Incident>;
    this.incidentService.updateIncident(d._id, patch).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.snackBar.open(assigneeId ? 'Incident assigned' : 'Incident unassigned', 'Dismiss', { duration: 3000 });
      },
    });
  }

  addNote() {
    const d = this.detail();
    const content = this.newNote().trim();
    if (!d || !content) return;
    this.noteLoading.set(true);
    this.incidentService.addNote(d._id, content).pipe(finalize(() => this.noteLoading.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.newNote.set('');
        this.snackBar.open('Note added', 'Dismiss', { duration: 3000 });
      },
    });
  }

  generateSummary() {
    const d = this.detail();
    if (!d) return;
    this.aiLoading.set(true);
    this.incidentService.summarize(d._id).pipe(finalize(() => this.aiLoading.set(false))).subscribe({
      next: result => {
        this.aiSourceOverride.set(result.source);
        this.detail.update(cur => (cur ? { ...cur, aiSummary: result.summary, aiGeneratedAt: new Date().toISOString() } : cur));
        this.snackBar.open(result.source === 'ai' ? 'AI summary generated' : 'Template summary generated (AI not configured)', 'Dismiss', { duration: 3000 });
        this.refreshDetail(d._id);
      },
    });
  }

  /** Re-read the incident (timeline changes server-side) without flashing the pane. */
  private refreshDetail(id: string) {
    this.incidentService.getIncident(id).subscribe({
      next: inc => {
        if (this.selectedId() === id) this.applyServerCopy(inc);
      },
    });
  }

  saveResolution() {
    const d = this.detail();
    const text = (this.resolutionDraft() ?? '').trim();
    if (!d || !text) return;
    this.saving.set(true);
    this.incidentService.updateIncident(d._id, { resolutionSummary: text }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.resolutionDraft.set(null);
        this.snackBar.open('Resolution summary saved', 'Dismiss', { duration: 3000 });
      },
    });
  }

  confirmAddAlerts() {
    const d = this.detail();
    const ids = this.alertsToAdd();
    if (!d || !ids.length) return;
    this.saving.set(true);
    this.incidentService.addAlerts(d._id, ids).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.addingAlerts.set(false);
        this.alertsToAdd.set([]);
        this.snackBar.open(`${ids.length} alert${ids.length === 1 ? '' : 's'} added`, 'Dismiss', { duration: 3000 });
      },
    });
  }

  removeAlert(alertId: string) {
    const d = this.detail();
    if (!d || this.saving()) return;
    this.saving.set(true);
    this.incidentService.removeAlert(d._id, alertId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.applyServerCopy(inc);
        this.snackBar.open('Alert removed from incident', 'Dismiss', { duration: 3000 });
      },
    });
  }

  // ---- create flow -----------------------------------------------------------

  startCreate() {
    this.creating.set(true);
    this.createForm.reset({ title: '', description: '', severity: 'medium' });
    this.createAlertIds.set([]);
  }

  cancelCreate() {
    this.creating.set(false);
  }

  submitCreate() {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    const { title, description, severity } = this.createForm.getRawValue();
    const alertIds = this.createAlertIds();
    const payload: Partial<Incident> = { title, description, severity };
    if (alertIds.length) payload.alertIds = alertIds;
    this.saving.set(true);
    this.incidentService.createIncident(payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: inc => {
        this.creating.set(false);
        this.snackBar.open('Incident created', 'Dismiss', { duration: 3000 });
        this.loadStats();
        this.currentPage.set(1);
        this.loadIncidents(inc._id);
      },
    });
  }

  // ---- view helpers --------------------------------------------------------------

  alertCount(i: Incident): number {
    return Array.isArray(i.alertIds) ? i.alertIds.length : 0;
  }

  assigneeName(i: Incident): string | null {
    return i.assignedTo && typeof i.assignedTo === 'object' ? i.assignedTo.name : null;
  }

  assigneeId(i: Incident): string {
    if (!i.assignedTo) return '';
    return typeof i.assignedTo === 'object' ? i.assignedTo._id : i.assignedTo;
  }

  actorName(actor: TimelineEntry['performedBy']): string {
    if (!actor) return 'System';
    if (typeof actor === 'object') return actor.name || actor.email || 'Unknown';
    return 'Unknown';
  }

  private entries(action: TimelineEntry['action']): TimelineEntry[] {
    return (this.detail()?.timeline ?? []).filter(t => t.action === action);
  }

  private endOfDay(value: Date | string): string {
    const d = new Date(value);
    d.setHours(23, 59, 59, 999);
    return d.toISOString();
  }

  /** Minimal markdown (headings, bullets, bold, italic, code) rendered as structure, never as raw HTML. */
  private parseMarkdown(text: string): MdBlock[] {
    const blocks: MdBlock[] = [];
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const h = /^#{1,3}\s+(.*)$/.exec(line);
      const li = /^[-*]\s+(.*)$/.exec(line);
      const body = h ? h[1] : li ? li[1] : line;
      const parts: MdPart[] = body
        .split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/)
        .filter(Boolean)
        .map(p =>
          p.startsWith('**') ? { text: p.slice(2, -2), style: 'b' as const }
          : p.startsWith('`') ? { text: p.slice(1, -1), style: 'c' as const }
          : p.startsWith('*') && p.length > 2 ? { text: p.slice(1, -1), style: 'i' as const }
          : { text: p, style: '' as const },
        );
      blocks.push({ kind: h ? 'h' : li ? 'li' : 'p', parts });
    }
    return blocks;
  }
}
