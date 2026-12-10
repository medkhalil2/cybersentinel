import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { DashboardService } from '../../../core/services/dashboard.service';
import { AuditLog, AuditLogFilters } from '../../../shared/models/dashboard.model';
import { debounceTime, finalize } from 'rxjs/operators';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatButtonModule, MatIconModule, MatPaginatorModule,
    MatProgressSpinnerModule, MatTooltipModule, MatDatepickerModule, MatNativeDateModule,
  ],
  template: `
    <div class="audit-page">
      <form [formGroup]="filterForm" class="toolbar" role="search">
        <label class="search">
          <mat-icon aria-hidden="true">search</mat-icon>
          <input formControlName="search" placeholder="Search audit logs" aria-label="Search audit logs" />
        </label>
        <select formControlName="action" aria-label="Action">
          <option value="">All actions</option>
          <option value="USER_LOGIN">User login</option>
          <option value="USER_LOGIN_FAILED">Login failed</option>
          <option value="USER_CREATED">User created</option>
          <option value="USER_UPDATED">User updated</option>
          <option value="USER_DEACTIVATED">User deactivated</option>
          <option value="IMPORT_COMPLETED">Import completed</option>
          <option value="ALERT_CREATED">Alert created</option>
          <option value="ALERT_STATUS_CHANGED">Alert status changed</option>
          <option value="INCIDENT_CREATED">Incident created</option>
          <option value="INCIDENT_STATUS_CHANGED">Incident status changed</option>
          <option value="RULE_CREATED">Rule created</option>
          <option value="RULE_UPDATED">Rule updated</option>
        </select>
        <select formControlName="resourceType" aria-label="Resource type">
          <option value="">All resources</option>
          <option value="user">User</option>
          <option value="alert">Alert</option>
          <option value="incident">Incident</option>
          <option value="rule">Rule</option>
          <option value="import">Import</option>
        </select>
        <label class="date">
          <input [matDatepicker]="startPicker" formControlName="startDate" placeholder="From" aria-label="Start date" />
          <mat-datepicker-toggle [for]="startPicker"></mat-datepicker-toggle>
          <mat-datepicker #startPicker></mat-datepicker>
        </label>
        <label class="date">
          <input [matDatepicker]="endPicker" formControlName="endDate" placeholder="To" aria-label="End date" />
          <mat-datepicker-toggle [for]="endPicker"></mat-datepicker-toggle>
          <mat-datepicker #endPicker></mat-datepicker>
        </label>
        <button type="button" class="ghost" (click)="clearFilters()">Clear</button>
        <span class="count mono">{{ totalLogs() }} entries</span>
      </form>

      @if (isLoading()) {
        <div class="state"><mat-spinner diameter="24"></mat-spinner><span>Loading audit logs</span></div>
      } @else if (logs().length === 0) {
        <div class="state"><span>No audit entries match these filters.</span></div>
      } @else {
        <div class="table-wrap">
          <table class="dense mono">
            <thead>
              <tr>
                <th class="c-exp"><span class="sr-only">Details</span></th>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Resource ID</th>
                <th>Actor</th>
                <th>IP address</th>
              </tr>
            </thead>
            <tbody>
              @for (log of logs(); track log._id) {
                <tr (click)="toggle(log)" [class.open]="isOpen(log)">
                  <td class="c-exp">
                    <button type="button" class="exp" [attr.aria-expanded]="isOpen(log)" [attr.aria-label]="isOpen(log) ? 'Hide details' : 'Show details'" (click)="toggle(log); $event.stopPropagation()">
                      <mat-icon>{{ isOpen(log) ? 'expand_more' : 'chevron_right' }}</mat-icon>
                    </button>
                  </td>
                  <td class="muted">{{ formatDate(log.createdAt) }}</td>
                  <td class="action">{{ formatAction(log.action) }}</td>
                  <td>{{ log.resourceType }}</td>
                  <td class="muted">{{ log.resourceId || '-' }}</td>
                  <td class="sans">{{ getActorName(log.actorId) }}</td>
                  <td class="muted">{{ log.ipAddress || '-' }}</td>
                </tr>
                @if (isOpen(log)) {
                  <tr class="detail">
                    <td></td>
                    <td colspan="6">
                      @if (objectKeys(log.metadata ?? {}).length === 0) {
                        <span class="sans muted">No additional metadata</span>
                      } @else {
                        <pre>{{ metadataJson(log) }}</pre>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          [length]="totalLogs()"
          [pageSize]="pageSize()"
          [pageIndex]="currentPage() - 1"
          [pageSizeOptions]="[10, 25, 50, 100]"
          (page)="onPageChange($event)"
          showFirstLastButtons
          aria-label="Select page">
        </mat-paginator>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .audit-page { padding: 16px 24px; display: flex; flex-direction: column; gap: 12px; }
    .mono { font-family: var(--font-mono); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

    .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .toolbar .search, .toolbar .date {
      display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 10px;
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
      color: var(--fg-muted);
    }
    .toolbar .search { min-width: 240px; }
    .toolbar .date { padding: 0 0 0 10px; width: 156px; }
    .toolbar .date input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; color: var(--fg-primary); font-family: var(--font-mono); font-size: 13px; }
    .toolbar .date mat-datepicker-toggle { --mdc-icon-button-icon-size: 18px; --mdc-icon-button-state-layer-size: 32px; color: var(--fg-secondary); }
    .toolbar .search mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .toolbar .search input { flex: 1; background: none; border: 0; outline: 0; color: var(--fg-primary); font: inherit; font-family: inherit; font-size: 14px; }
    .toolbar .search:focus-within, .toolbar .date:focus-within, .toolbar select:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 0; }
    .toolbar select {
      height: 36px; padding: 0 8px; font: inherit; font-size: 14px; color: var(--fg-primary);
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
    }
    .ghost { height: 36px; padding: 0 10px; background: none; border: 0; color: var(--fg-secondary); font: inherit; font-size: 14px; cursor: pointer; border-radius: var(--radius-button); }
    .ghost:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .count { margin-left: auto; font-size: 13px; color: var(--fg-secondary); }

    .table-wrap { background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-card); overflow-x: auto; }
    .dense { width: 100%; border-collapse: collapse; font-size: 13px; }
    .dense th { height: 36px; padding: 0 12px; text-align: left; font-family: inherit; font-weight: 500; font-size: 13px; color: var(--fg-secondary); border-bottom: 1px solid var(--border-primary); white-space: nowrap; }
    .dense td { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--border-primary); color: var(--fg-primary); white-space: nowrap; }
    .dense tbody tr { cursor: pointer; }
    .dense tbody tr:hover { background: var(--bg-tertiary); }
    .dense tbody tr.open { background: var(--bg-hover); }
    .dense tbody tr.detail { cursor: default; background: var(--bg-primary); }
    .dense tbody tr.detail td { height: auto; padding: 8px 12px 12px; white-space: normal; }
    .dense tbody tr:last-child td { border-bottom: 0; }
    .muted { color: var(--fg-secondary) !important; }
    .sans { font-family: var(--font-sans, inherit); font-size: 14px; }
    .action { font-family: var(--font-sans, inherit); font-size: 14px; }
    .c-exp { width: 40px; padding-right: 0 !important; }
    .exp { display: inline-flex; background: none; border: 0; padding: 0; color: var(--fg-secondary); cursor: pointer; border-radius: 4px; }
    .exp:focus-visible { outline: 2px solid var(--accent-primary); }
    pre { margin: 0; font-family: var(--font-mono); font-size: 13px; line-height: 1.5; color: var(--fg-primary); white-space: pre-wrap; word-break: break-word; }

    .state { display: flex; align-items: center; justify-content: center; gap: 12px; height: 120px; color: var(--fg-secondary);
      border: 1px dashed var(--border-secondary); border-radius: var(--radius-card); }
    mat-paginator { background: transparent; }
  `],
})
export class AuditLogsComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private fb = inject(FormBuilder);

  logs = signal<AuditLog[]>([]);
  isLoading = signal(false);
  totalLogs = signal(0);
  pageSize = signal(50);
  currentPage = signal(1);
  expandedId = signal<string | null>(null);

  filterForm: FormGroup;

  constructor() {
    this.filterForm = this.fb.group({
      search: [''],
      action: [''],
      resourceType: [''],
      startDate: [null],
      endDate: [null],
    });
    this.filterForm.valueChanges.pipe(debounceTime(250)).subscribe(() => this.applyFilters());
  }

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.isLoading.set(true);
    
    const filters: AuditLogFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      ...this.filterForm.value,
      startDate: this.filterForm.value.startDate ? new Date(this.filterForm.value.startDate).toISOString() : undefined,
      endDate: this.filterForm.value.endDate ? new Date(this.filterForm.value.endDate).toISOString() : undefined,
    };

    this.dashboardService.getAuditLogs(filters).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: (response) => {
        this.logs.set(response.data);
        this.totalLogs.set(response.pagination.total);
      },
      error: () => {
        this.logs.set([]);
        this.totalLogs.set(0);
      },
    });
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadLogs();
  }

  clearFilters() {
    this.filterForm.reset({
      search: '', action: '', resourceType: '', startDate: null, endDate: null
    });
  }

  onPageChange(event: any) {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadLogs();
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString();
  }

  formatAction(action: string): string {
    return action
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  getActorName(actorId: any): string {
    if (!actorId) return 'System';
    if (typeof actorId === 'object') return actorId.name || actorId.email || 'Unknown';
    return 'Unknown';
  }

  // Provide Object.keys for template usage
  objectKeys(obj: Record<string, unknown>): string[] {
    return Object.keys(obj);
  }

  isOpen(log: AuditLog): boolean {
    return this.expandedId() === log._id;
  }

  toggle(log: AuditLog) {
    this.expandedId.update(id => (id === log._id ? null : log._id));
  }

  metadataJson(log: AuditLog): string {
    return JSON.stringify(log.metadata ?? {}, null, 2);
  }
}
