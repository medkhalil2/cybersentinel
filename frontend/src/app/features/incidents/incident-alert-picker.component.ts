import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, startWith, switchMap, tap } from 'rxjs/operators';
import { AlertService } from '../../core/services/alert.service';
import { Alert } from '../../shared/models/alert.model';
import { InvGlyphComponent } from '../../shared/ui/inv-glyph.component';
import { formatUtcShort, humanize } from '../../shared/ui/inv-format';

/** Searchable multi-select list of alerts, used to create an incident from alerts or add alerts to one. */
@Component({
  selector: 'app-incident-alert-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InvGlyphComponent],
  template: `
    <div class="search">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.2"/><path d="m10.2 10.2 3 3"/></svg>
      <input class="field" type="search" placeholder="Search alerts by title" aria-label="Search alerts"
             (input)="query$.next($any($event.target).value)" />
    </div>
    <ul class="alerts" aria-label="Alerts to link" [attr.aria-busy]="loading()">
      @for (a of visible(); track a._id) {
        <li>
          <label class="row">
            <input type="checkbox" [checked]="selected().includes(a._id)" (change)="toggle(a._id)" />
            <app-inv-glyph [value]="a.severity" />
            <span class="title">{{ a.title }}</span>
            <span class="meta">{{ label(a.status) }}</span>
            <span class="meta mono">{{ short(a.firstSeen) }}</span>
          </label>
        </li>
      } @empty {
        <li class="none">{{ loading() ? 'Loading alerts...' : 'No matching alerts' }}</li>
      }
    </ul>
  `,
  styleUrl: './incident-alert-picker.component.scss',
})
export class IncidentAlertPickerComponent {
  private alertService = inject(AlertService);

  /** Alert ids that are already linked and must not be offered again. */
  readonly exclude = input<string[]>([]);
  /** Selected alert ids (two-way). */
  readonly selected = model<string[]>([]);

  protected readonly query$ = new Subject<string>();
  private readonly alerts = signal<Alert[]>([]);
  protected readonly loading = signal(true);
  protected readonly visible = computed(() => {
    const skip = new Set(this.exclude());
    return this.alerts().filter(a => !skip.has(a._id));
  });
  protected readonly label = humanize;
  protected readonly short = formatUtcShort;

  constructor() {
    this.query$.pipe(
      startWith(''),
      debounceTime(250),
      distinctUntilChanged(),
      tap(() => this.loading.set(true)),
      switchMap(search =>
        this.alertService.getAlerts({ limit: 50, search: search.trim() || undefined }).pipe(catchError(() => of(null))),
      ),
      takeUntilDestroyed(),
    ).subscribe(res => {
      this.alerts.set(res?.data ?? []);
      this.loading.set(false);
    });
  }

  protected toggle(id: string) {
    this.selected.update(ids => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]));
  }
}
