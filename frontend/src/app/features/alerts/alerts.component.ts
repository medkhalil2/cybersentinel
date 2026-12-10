import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/auth/auth.service';
import { UserService } from '../../core/services/user.service';
import { Alert, AlertFilters } from '../../shared/models/alert.model';
import { AlertsGlyphComponent } from '../../shared/ui/alerts-glyph.component';
import { AlertDetailPaneComponent, AssigneeOption } from './alert-detail-pane.component';
import {
  AlertStatus, SEVERITY_LABEL, SEVERITY_ORDER, STATUS_LABEL, STATUS_ORDER,
  eventCount, fmtRange,
} from './alerts-format';

interface QueueFilters {
  search: string;
  status: string;
  severity: string;
  assignedTo: string;
  startDate: string;
  endDate: string;
}

const EMPTY_FILTERS: QueueFilters = { search: '', status: '', severity: '', assignedTo: '', startDate: '', endDate: '' };
const PAGE_SIZE = 50;

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [AlertsGlyphComponent, AlertDetailPaneComponent],
  template: `
    <section class="queue" aria-label="Alert queue">
      <div class="toolbar">
        <div class="trow">
          <label class="sr" for="q-search">Search alerts</label>
          <input id="q-search" type="search" class="search" placeholder="Search alerts" autocomplete="off"
            [value]="filters().search" (input)="onSearch($any($event.target).value)" />
          <button type="button" class="ftoggle" [attr.aria-expanded]="filtersOpen()" aria-controls="q-filters"
            (click)="filtersOpen.set(!filtersOpen())">
            Filters
            @if (activeFilterCount() > 0) { <span class="badge mono">{{ activeFilterCount() }}</span> }
          </button>
        </div>
        @if (filtersOpen()) {
          <div class="fpanel" id="q-filters">
            <label>Status
              <select [value]="filters().status" (change)="setFilter('status', $any($event.target).value)">
                <option value="">All statuses</option>
                @for (s of statuses; track s) { <option [value]="s" [selected]="filters().status === s">{{ statusLabel[s] }}</option> }
              </select>
            </label>
            <label>Severity
              <select [value]="filters().severity" (change)="setFilter('severity', $any($event.target).value)">
                <option value="">All severities</option>
                @for (s of severities; track s) { <option [value]="s" [selected]="filters().severity === s">{{ severityLabel[s] }}</option> }
              </select>
            </label>
            <label>Assignee
              <select [value]="filters().assignedTo" (change)="setFilter('assignedTo', $any($event.target).value)">
                <option value="">Anyone</option>
                @for (o of assignees(); track o.id) { <option [value]="o.id" [selected]="filters().assignedTo === o.id">{{ o.name }}</option> }
              </select>
            </label>
            <span class="spacer"></span>
            <label>First seen from
              <input type="date" [value]="filters().startDate" (change)="setFilter('startDate', $any($event.target).value)" />
            </label>
            <label>to
              <input type="date" [value]="filters().endDate" (change)="setFilter('endDate', $any($event.target).value)" />
            </label>
            <button type="button" class="link" [disabled]="activeFilterCount() === 0" (click)="clearFilters()">Clear filters</button>
          </div>
        }
        <div class="qcount mono" aria-live="polite">
          @if (!loading() && !error()) { {{ alerts().length }} of {{ total() }} alerts }
        </div>
      </div>

      <div class="qlist" role="listbox" aria-label="Alerts">
        @if (loading()) {
          <div class="qstate" role="status"><span class="spin" aria-hidden="true"></span><p>Loading alerts</p></div>
        } @else if (error()) {
          <div class="qstate" role="alert">
            <p class="qtitle">Could not load alerts</p>
            <p class="muted">{{ error() }}</p>
            <button type="button" class="btn" (click)="reload()">Try again</button>
          </div>
        } @else if (alerts().length === 0) {
          <div class="qstate">
            <p class="qtitle">{{ activeFilterCount() ? 'No alerts match these filters' : 'No alerts yet' }}</p>
            <p class="muted">{{ activeFilterCount() ? 'Loosen or clear the filters to see more.' : 'Alerts appear here when a detection rule fires.' }}</p>
            @if (activeFilterCount()) { <button type="button" class="btn" (click)="clearFilters()">Clear filters</button> }
          </div>
        } @else {
          @for (g of groups(); track g.status) {
            <div class="grp" role="presentation">
              <app-alerts-glyph [value]="g.status" />
              <span class="gname">{{ statusLabel[g.status] }}</span>
              <span class="c mono">{{ g.items.length }}</span>
            </div>
            @for (a of g.items; track a._id) {
              <button type="button" class="row" role="option" [id]="'row-' + a._id" [attr.aria-selected]="a._id === selectedId()" (click)="select(a._id)">
                <app-alerts-glyph class="g" [value]="a.severity" />
                <span class="t">{{ a.title }}</span>
                <span class="cnt mono">{{ count(a) }}</span>
                <span class="sub">
                  <span class="sv">{{ severityLabel[a.severity] }}</span>
                  <span class="mono">{{ range(a) }}</span>
                  <span class="evl">{{ count(a) === 1 ? 'event' : 'events' }}</span>
                </span>
              </button>
            }
          }
          @if (hasMore()) {
            <div class="more">
              <button type="button" class="btn" [disabled]="loadingMore()" (click)="loadMore()">
                {{ loadingMore() ? 'Loading' : 'Load more (' + (total() - alerts().length) + ' left)' }}
              </button>
            </div>
          }
        }
      </div>

      <div class="qfoot">
        <div class="legend">
          @for (s of severities; track s) { <span><app-alerts-glyph [value]="s" [size]="12" />{{ severityLabel[s] }}</span> }
        </div>
        <div><kbd>j</kbd> <kbd>k</kbd> or <kbd>&uarr;</kbd> <kbd>&darr;</kbd> move through the queue</div>
      </div>
    </section>

    <app-alert-detail-pane
      class="detail"
      aria-live="polite"
      [alert]="detail()"
      [loading]="detailLoading()"
      [error]="detailError()"
      [position]="position()"
      [total]="order().length"
      [hasPrev]="position() > 1"
      [hasNext]="position() > 0 && position() < order().length"
      [canEdit]="canEdit()"
      [assignees]="assignees()"
      [creatingIncident]="creatingIncident()"
      (prev)="move(-1)"
      (next)="move(1)"
      (retry)="loadDetail(selectedId())"
      (statusChange)="changeStatus($event)"
      (assign)="assign($event)"
      (createIncident)="createIncident()"
      (updated)="onPaneUpdated($event)" />
  `,
  styles: [`
    :host { display: grid; grid-template-columns: 392px minmax(0, 1fr); height: 100%; min-height: 0; overflow: hidden; color: var(--fg-primary); font-size: 14px; }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .muted { color: var(--fg-muted); }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    button, input, select { font: inherit; color: inherit; }
    button { background: none; border: 0; cursor: pointer; }
    :focus-visible { outline: 2px solid var(--accent-primary); outline-offset: -2px; }

    .queue { background: var(--bg-secondary); border-right: 1px solid var(--border-primary); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
    .toolbar { padding: 10px 12px 6px; border-bottom: 1px solid var(--border-primary); display: grid; gap: 8px; }
    .trow { display: flex; gap: 8px; }
    .search { flex: 1; min-width: 0; height: 34px; border: 1px solid var(--border-secondary); background: var(--bg-primary); color: var(--fg-primary); border-radius: 6px; padding: 0 10px; }
    .search::placeholder { color: var(--fg-muted); }
    .ftoggle { height: 34px; padding: 0 12px; border: 1px solid var(--border-secondary); border-radius: 6px; display: inline-flex; align-items: center; gap: 8px; background: var(--bg-tertiary); }
    .ftoggle:hover { background: var(--bg-hover); }
    .ftoggle[aria-expanded=true] { background: var(--bg-hover); }
    .badge { font-size: 12px; background: var(--fg-primary); color: var(--bg-primary); border-radius: 9px; padding: 0 6px; }
    .fpanel { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .fpanel label { display: grid; gap: 2px; font-size: 12px; color: var(--fg-muted); }
    .fpanel select, .fpanel input { height: 32px; border: 1px solid var(--border-secondary); background: var(--bg-primary); color: var(--fg-primary); border-radius: 6px; padding: 0 6px; font-size: 14px; min-width: 0; }
    .fpanel select option { background: var(--bg-secondary); color: var(--fg-primary); }
    .spacer { display: none; }
    .link { justify-self: start; align-self: end; height: 32px; color: var(--fg-secondary); text-decoration: underline; text-underline-offset: 3px; }
    .link:disabled { opacity: .5; cursor: default; text-decoration: none; }
    .qcount { color: var(--fg-muted); font-size: 12px; min-height: 16px; }

    .qlist { overflow: auto; flex: 1; padding: 6px 8px; }
    .qstate { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 20px; text-align: center; }
    .qstate p { margin: 0; }
    .qtitle { font-weight: 600; }
    .spin { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--border-secondary); border-top-color: var(--accent-primary); animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 3s; } }

    .grp { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 8px; margin-top: 10px; font-size: 13px; font-weight: 500; }
    .grp:first-child { margin-top: 2px; }
    .gname { color: var(--fg-primary); }
    .c { color: var(--fg-muted); font-weight: 400; }
    .row { display: grid; grid-template-columns: 20px 1fr auto; gap: 3px 10px; width: 100%; text-align: left; padding: 11px 10px; border-radius: var(--radius-card); border: 1px solid transparent; align-items: center; min-height: 68px; }
    .row:hover { background: var(--bg-tertiary); }
    .row[aria-selected=true] { background: var(--bg-hover); border-color: var(--accent-primary); }
    .row .g { grid-row: 1 / 3; align-self: start; margin-top: 4px; }
    .t { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cnt { text-align: right; }
    .sub { grid-column: 2 / 4; display: flex; gap: 12px; color: var(--fg-muted); white-space: nowrap; }
    .sv { color: var(--fg-secondary); font-weight: 500; min-width: 52px; }
    .evl { margin-left: auto; }
    .more { padding: 10px 4px; display: flex; justify-content: center; }

    .qfoot { border-top: 1px solid var(--border-primary); padding: 12px 16px 14px; color: var(--fg-muted); display: grid; gap: 10px; }
    .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; }
    .legend span { display: inline-flex; gap: 6px; align-items: center; }
    kbd { font: 500 12px var(--font-mono); border: 1px solid var(--border-secondary); background: var(--bg-tertiary); color: var(--fg-secondary); border-radius: 4px; padding: 1px 6px; min-width: 22px; text-align: center; display: inline-block; }

    .btn { height: 34px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--border-secondary); background: var(--bg-tertiary); font-weight: 500; }
    .btn:hover:not(:disabled) { background: var(--bg-hover); }
    .btn:disabled { opacity: .6; cursor: default; }

    @media (max-width: 900px) {
      :host { grid-template-columns: 1fr; grid-template-rows: minmax(220px, 45%) minmax(0, 1fr); }
      .queue { border-right: 0; border-bottom: 1px solid var(--border-primary); }
    }
  `],
})
export class AlertsComponent implements OnInit {
  private readonly alertService = inject(AlertService);
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly statuses = STATUS_ORDER;
  readonly severities = SEVERITY_ORDER;
  readonly statusLabel = STATUS_LABEL;
  readonly severityLabel = SEVERITY_LABEL;
  readonly count = eventCount;
  readonly range = (a: Alert) => fmtRange(a.firstSeen, a.lastSeen);

  readonly alerts = signal<Alert[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal('');
  private page = 1;

  readonly filters = signal<QueueFilters>({ ...EMPTY_FILTERS });
  readonly filtersOpen = signal(false);
  readonly assignees = signal<AssigneeOption[]>([]);

  readonly selectedId = signal('');
  readonly detail = signal<Alert | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal('');
  readonly creatingIncident = signal(false);

  readonly canEdit = this.auth.isAnalyst;

  readonly activeFilterCount = computed(() => Object.values(this.filters()).filter(v => v !== '').length);
  readonly hasMore = computed(() => this.alerts().length < this.total());

  readonly groups = computed(() => {
    const rank = (s: string) => SEVERITY_ORDER.indexOf(s as Alert['severity']);
    return STATUS_ORDER
      .map(status => ({
        status,
        items: this.alerts()
          .filter(a => a.status === status)
          .sort((a, b) => rank(a.severity) - rank(b.severity) || new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()),
      }))
      .filter(g => g.items.length > 0);
  });

  readonly order = computed(() => this.groups().flatMap(g => g.items));
  readonly position = computed(() => this.order().findIndex(a => a._id === this.selectedId()) + 1);

  private listSub?: Subscription;
  private detailSub?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = params.get('id');
      if (id && id !== this.selectedId()) {
        this.selectedId.set(id);
        this.loadDetail(id);
      }
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
    this.loadAssignees();
    this.loadAlerts(true);
  }

  private loadAssignees() {
    const me = this.auth.user();
    const base: AssigneeOption[] = me ? [{ id: me._id, name: `${me.name} (you)` }] : [];
    this.assignees.set(base);
    if (!this.auth.isAdmin()) return;
    this.userService.getUsers({ limit: 100, isActive: true }).subscribe({
      next: res => {
        const list = res.data.map(u => ({ id: u._id, name: u._id === me?._id ? `${u.name} (you)` : u.name }));
        this.assignees.set(list);
      },
    });
  }

  private buildFilters(page: number): AlertFilters {
    const f = this.filters();
    return {
      page,
      limit: PAGE_SIZE,
      search: f.search || undefined,
      status: f.status || undefined,
      severity: f.severity || undefined,
      assignedTo: f.assignedTo || undefined,
      startDate: f.startDate ? new Date(`${f.startDate}T00:00:00.000Z`).toISOString() : undefined,
      endDate: f.endDate ? new Date(`${f.endDate}T23:59:59.999Z`).toISOString() : undefined,
    };
  }

  loadAlerts(reset: boolean) {
    this.listSub?.unsubscribe();
    const page = reset ? 1 : this.page + 1;
    if (reset) {
      this.loading.set(true);
      this.error.set('');
    } else {
      this.loadingMore.set(true);
    }
    this.listSub = this.alertService.getAlerts(this.buildFilters(page)).subscribe({
      next: res => {
        this.page = page;
        this.alerts.update(list => (reset ? res.data : [...list, ...res.data]));
        this.total.set(res.pagination.total);
        this.loading.set(false);
        this.loadingMore.set(false);
        if (!this.selectedId() && this.order().length > 0) this.select(this.order()[0]._id);
      },
      error: () => {
        this.loading.set(false);
        this.loadingMore.set(false);
        if (reset) {
          this.alerts.set([]);
          this.total.set(0);
          this.error.set('The server did not respond. Check your connection and try again.');
        } else {
          this.snackBar.open('Failed to load more alerts', 'Dismiss', { duration: 3000 });
        }
      },
    });
  }

  reload() {
    this.loadAlerts(true);
  }

  loadMore() {
    this.loadAlerts(false);
  }

  onSearch(value: string) {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.setFilter('search', value.trim()), 300);
  }

  setFilter(key: keyof QueueFilters, value: string) {
    if (this.filters()[key] === value) return;
    this.filters.update(f => ({ ...f, [key]: value }));
    this.loadAlerts(true);
  }

  clearFilters() {
    this.filters.set({ ...EMPTY_FILTERS });
    this.loadAlerts(true);
  }

  select(id: string) {
    if (!id || id === this.selectedId()) return;
    this.router.navigate([], { relativeTo: this.route, queryParams: { id }, queryParamsHandling: 'merge', replaceUrl: true });
    // The queryParamMap subscription loads the detail; scroll the row into view for keyboard moves.
    setTimeout(() => document.getElementById('row-' + id)?.scrollIntoView({ block: 'nearest' }));
  }

  move(delta: number) {
    const order = this.order();
    if (order.length === 0) return;
    const idx = order.findIndex(a => a._id === this.selectedId());
    const next = idx < 0 ? (delta > 0 ? 0 : order.length - 1) : idx + delta;
    if (next >= 0 && next < order.length) this.select(order[next]._id);
  }

  loadDetail(id: string) {
    if (!id) return;
    this.detailSub?.unsubscribe();
    this.detail.set(null);
    this.detailError.set('');
    this.detailLoading.set(true);
    this.detailSub = this.alertService.getAlert(id).subscribe({
      next: alert => {
        this.detail.set(alert);
        this.detailLoading.set(false);
        this.patchList(alert);
      },
      error: () => {
        this.detailLoading.set(false);
        this.detailError.set('The alert may have been removed, or the server is unreachable.');
      },
    });
  }

  private patchList(a: Alert) {
    this.alerts.update(list => list.map(x => (x._id === a._id
      ? { ...x, status: a.status, assignedTo: a.assignedTo, lastSeen: a.lastSeen, notes: a.notes }
      : x)));
  }

  onPaneUpdated(a: Alert) {
    if (a._id !== this.selectedId()) return;
    this.detail.set(a);
    this.patchList(a);
  }

  changeStatus(status: AlertStatus) {
    const a = this.detail();
    if (!a || !this.canEdit() || a.status === status) return;
    this.alertService.updateAlert(a._id, { status }).subscribe({
      next: updated => {
        this.snackBar.open(`Alert marked ${STATUS_LABEL[status].toLowerCase()}`, 'Dismiss', { duration: 3000 });
        this.onPaneUpdated(updated);
      },
      error: () => this.snackBar.open('Failed to update alert', 'Dismiss', { duration: 3000 }),
    });
  }

  assign(userId: string | null) {
    const a = this.detail();
    if (!a || !this.canEdit()) return;
    this.alertService.updateAlert(a._id, { assignedTo: userId } as unknown as Partial<Alert>).subscribe({
      next: updated => {
        this.snackBar.open(userId ? 'Alert assigned' : 'Alert unassigned', 'Dismiss', { duration: 3000 });
        this.onPaneUpdated(updated);
      },
      error: () => this.snackBar.open('Failed to assign alert', 'Dismiss', { duration: 3000 }),
    });
  }

  createIncident() {
    const a = this.detail();
    if (!a || !this.canEdit() || this.creatingIncident()) return;
    this.creatingIncident.set(true);
    this.alertService.createIncident(a._id, { title: a.title, description: a.description, severity: a.severity }).subscribe({
      next: () => {
        this.creatingIncident.set(false);
        this.snackBar.open('Incident created', 'Open incidents', { duration: 6000 })
          .onAction().subscribe(() => this.router.navigate(['/incidents']));
      },
      error: () => {
        this.creatingIncident.set(false);
        this.snackBar.open('Failed to create incident', 'Dismiss', { duration: 3000 });
      },
    });
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
    if (document.querySelector('.cdk-overlay-pane .mat-mdc-dialog-container')) return;
    switch (e.key) {
      case 'j': case 'ArrowDown': e.preventDefault(); this.move(1); break;
      case 'k': case 'ArrowUp': e.preventDefault(); this.move(-1); break;
      case 'a': this.changeStatus('acknowledged'); break;
      case 'i': this.changeStatus('investigating'); break;
    }
  }
}
