import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, finalize, skip } from 'rxjs/operators';
import { EventService } from '../../core/services/event.service';
import { Event, EventFilters } from '../../shared/models/event.model';
import { InvGlyphComponent } from '../../shared/ui/inv-glyph.component';
import { formatUtc, humanize } from '../../shared/ui/inv-format';

type SortKey = NonNullable<EventFilters['sortBy']>;

interface Column { key: string; label: string; sort?: SortKey; cls?: string }

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [ReactiveFormsModule, MatDatepickerModule, MatNativeDateModule, MatPaginatorModule, InvGlyphComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
})
export class EventsComponent implements OnInit {
  private eventService = inject(EventService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);

  readonly humanize = humanize;
  readonly formatUtc = formatUtc;
  readonly severities = ['critical', 'high', 'medium', 'low', 'informational'];
  readonly columns: Column[] = [
    { key: 'timestamp', label: 'Time UTC', sort: 'timestamp', cls: 'c-time' },
    { key: 'severity', label: 'Severity', cls: 'c-sev' },
    { key: 'eventType', label: 'Event type', sort: 'eventType', cls: 'c-type' },
    { key: 'source', label: 'Source', sort: 'source', cls: 'c-src' },
    { key: 'username', label: 'User', sort: 'username', cls: 'c-user' },
    { key: 'sourceIp', label: 'Source IP', cls: 'c-ip' },
    { key: 'hostname', label: 'Host', cls: 'c-host' },
    { key: 'message', label: 'Message', cls: 'c-msg' },
  ];

  events = signal<Event[]>([]);
  isLoading = signal(false);
  totalEvents = signal(0);
  pageSize = signal(50);
  currentPage = signal(1);
  sources = signal<string[]>([]);
  eventTypes = signal<string[]>([]);
  sortBy = signal<SortKey>('timestamp');
  sortOrder = signal<'asc' | 'desc'>('desc');

  selectedId = signal<string | null>(null);
  selectedIndex = computed(() => this.events().findIndex(e => e._id === this.selectedId()));
  selectedEvent = computed(() => this.events()[this.selectedIndex()] ?? null);
  rawJson = computed(() => {
    const e = this.selectedEvent();
    return e ? JSON.stringify(e.rawEvent ?? {}, null, 2) : '';
  });

  filterForm: FormGroup = this.fb.group({
    search: [''],
    source: [''],
    eventType: [''],
    severity: [''],
    username: [''],
    sourceIp: [''],
    startDate: [null],
    endDate: [null],
  });

  constructor() {
    this.filterForm.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => this.applyFilters());
    // The header search box navigates here with ?search=; follow later changes too.
    this.route.queryParamMap.pipe(skip(1), takeUntilDestroyed()).subscribe(p => {
      const search = p.get('search') ?? '';
      if (search !== (this.filterForm.value.search ?? '')) this.filterForm.patchValue({ search });
    });
  }

  ngOnInit() {
    const search = this.route.snapshot.queryParamMap.get('search');
    if (search) this.filterForm.patchValue({ search }, { emitEvent: false });
    this.loadEvents();
    this.loadFilterOptions();
  }

  loadEvents() {
    this.isLoading.set(true);
    const f = this.filterForm.value;
    const filters: EventFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: f.search || undefined,
      source: f.source || undefined,
      eventType: f.eventType || undefined,
      severity: f.severity || undefined,
      username: f.username || undefined,
      sourceIp: f.sourceIp || undefined,
      startDate: f.startDate ? new Date(f.startDate).toISOString() : undefined,
      endDate: f.endDate ? this.endOfDay(f.endDate) : undefined,
      sortBy: this.sortBy(),
      sortOrder: this.sortOrder(),
    };

    this.eventService.getEvents(filters).pipe(finalize(() => this.isLoading.set(false))).subscribe({
      next: response => {
        this.events.set(response.data);
        this.totalEvents.set(response.pagination.total);
        if (this.selectedId() && !response.data.some(e => e._id === this.selectedId())) this.selectedId.set(null);
      },
      error: () => {
        this.events.set([]);
        this.totalEvents.set(0);
        this.selectedId.set(null);
      },
    });
  }

  loadFilterOptions() {
    this.eventService.getEventFacets().subscribe({
      next: ({ sources, eventTypes }) => {
        this.sources.set(sources);
        this.eventTypes.set(eventTypes);
      },
    });
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadEvents();
  }

  clearFilters() {
    this.filterForm.reset(
      { search: '', source: '', eventType: '', severity: '', username: '', sourceIp: '', startDate: null, endDate: null },
      { emitEvent: false },
    );
    this.applyFilters();
  }

  get filtersActive(): boolean {
    return Object.values(this.filterForm.value).some(v => !!v);
  }

  onPageChange(event: PageEvent) {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadEvents();
  }

  toggleSort(key: SortKey) {
    if (this.sortBy() === key) this.sortOrder.update(o => (o === 'asc' ? 'desc' : 'asc'));
    else {
      this.sortBy.set(key);
      this.sortOrder.set(key === 'timestamp' ? 'desc' : 'asc');
    }
    this.applyFilters();
  }

  ariaSort(key: SortKey | undefined): 'ascending' | 'descending' | 'none' | null {
    if (!key) return null;
    if (this.sortBy() !== key) return 'none';
    return this.sortOrder() === 'asc' ? 'ascending' : 'descending';
  }

  // ---- selection / drawer ---------------------------------------------------

  select(id: string) {
    this.selectedId.set(id);
  }

  close() {
    this.selectedId.set(null);
  }

  step(delta: number) {
    const list = this.events();
    if (!list.length) return;
    const i = this.selectedIndex();
    const next = i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + delta));
    this.selectedId.set(list[next]._id);
    queueMicrotask(() => document.querySelector('tr[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }));
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, [contenteditable="true"], .cdk-overlay-container')) return;
    const arrows = !!this.selectedId();
    if (e.key === 'j' || (arrows && e.key === 'ArrowDown')) {
      e.preventDefault();
      this.step(1);
    } else if (e.key === 'k' || (arrows && e.key === 'ArrowUp')) {
      e.preventDefault();
      this.step(-1);
    } else if (e.key === 'Escape' && this.selectedId()) {
      this.close();
    }
  }

  async copyRaw() {
    try {
      await navigator.clipboard.writeText(this.rawJson());
      this.snackBar.open('Raw event copied', 'Dismiss', { duration: 2000 });
    } catch {
      this.snackBar.open('Could not copy to the clipboard', 'Dismiss', { duration: 3000 });
    }
  }

  private endOfDay(value: Date | string): string {
    const d = new Date(value);
    d.setHours(23, 59, 59, 999);
    return d.toISOString();
  }
}
