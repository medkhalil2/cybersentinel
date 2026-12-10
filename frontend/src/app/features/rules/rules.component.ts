import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { debounceTime, finalize } from 'rxjs/operators';
import { RuleService } from '../../core/services/rule.service';
import { DetectionRule, RuleFilters } from '../../shared/models/rule.model';
import { RuleDialogComponent } from './rule-dialog.component';
import { AdmSeverityComponent } from '../../shared/ui/adm-severity.component';

@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatButtonModule, MatIconModule, MatPaginatorModule,
    MatProgressSpinnerModule, MatTooltipModule, MatMenuModule, MatDialogModule,
    MatSlideToggleModule, MatDividerModule, AdmSeverityComponent,
  ],
  template: `
    <div class="rules-page">
      <form [formGroup]="filterForm" class="toolbar" role="search">
        <label class="search">
          <mat-icon aria-hidden="true">search</mat-icon>
          <input formControlName="search" placeholder="Search rules" aria-label="Search rules" />
        </label>
        <select formControlName="eventType" aria-label="Event type">
          <option value="">All types</option>
          <option value="authentication_failure">Authentication failure</option>
          <option value="authentication_success">Authentication success</option>
          <option value="privilege_escalation">Privilege escalation</option>
          <option value="access_denied">Access denied</option>
        </select>
        <select formControlName="severity" aria-label="Severity">
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
          <option value="informational">Informational</option>
        </select>
        <select formControlName="enabled" aria-label="Enabled state">
          <option value="">Enabled and disabled</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
        <button type="button" class="ghost" (click)="clearFilters()">Clear</button>
        <span class="count mono">{{ totalRules() }} rules</span>
        <button type="button" mat-flat-button color="primary" class="primary" (click)="openRuleDialog()">
          <mat-icon>add</mat-icon> New rule
        </button>
      </form>

      @if (isLoading()) {
        <div class="state"><mat-spinner diameter="24"></mat-spinner><span>Loading rules</span></div>
      } @else if (rules().length === 0) {
        <div class="state"><span>No rules match these filters.</span></div>
      } @else {
        <div class="table-wrap">
          <table class="rules-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Severity</th>
                <th>Conditions</th>
                <th class="c-enabled">Enabled</th>
                <th>Updated</th>
                <th class="c-actions"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (rule of rules(); track rule._id) {
                <tr (click)="openRuleDialog(rule)" [class.off]="!rule.enabled">
                  <td class="name">
                    <span class="rule-name">{{ rule.name }}</span>
                    <span class="mono ver">v{{ rule.version }}</span>
                  </td>
                  <td class="mono type">{{ rule.eventType }}</td>
                  <td><adm-severity [level]="rule.severity"></adm-severity></td>
                  <td class="cond">{{ formatConditions(rule.conditions) }}</td>
                  <td class="c-enabled" (click)="$event.stopPropagation()">
                    <mat-slide-toggle
                      [checked]="rule.enabled"
                      (change)="toggleRule(rule, $event.checked)"
                      [disabled]="toggleLoading()"
                      [attr.aria-label]="'Enable ' + rule.name"
                    ></mat-slide-toggle>
                  </td>
                  <td class="mono date">{{ formatDate(rule.updatedAt) }}</td>
                  <td class="c-actions" (click)="$event.stopPropagation()">
                    <button mat-icon-button [matMenuTriggerFor]="ruleMenu" (click)="selectedRule.set(rule)" aria-label="Rule actions">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          [length]="totalRules()"
          [pageSize]="pageSize()"
          [pageIndex]="currentPage() - 1"
          [pageSizeOptions]="[10, 25, 50, 100]"
          (page)="onPageChange($event)"
          showFirstLastButtons
          aria-label="Select page">
        </mat-paginator>
      }

      <mat-menu #ruleMenu="matMenu">
        <button mat-menu-item (click)="editRule(selectedRule())"><mat-icon>edit</mat-icon><span>Edit</span></button>
        <button mat-menu-item (click)="duplicateRule(selectedRule())"><mat-icon>content_copy</mat-icon><span>Duplicate</span></button>
        <button mat-menu-item (click)="testRule(selectedRule())"><mat-icon>science</mat-icon><span>Test rule</span></button>
        <mat-divider></mat-divider>
        <button mat-menu-item (click)="deleteRule(selectedRule())"><mat-icon>delete</mat-icon><span>Delete</span></button>
      </mat-menu>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .rules-page { padding: 16px 24px; display: flex; flex-direction: column; gap: 12px; }
    .mono { font-family: var(--font-mono); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

    .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .toolbar .search {
      display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 10px; min-width: 240px;
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
      color: var(--fg-muted);
    }
    .toolbar .search mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .toolbar .search input { flex: 1; background: none; border: 0; outline: 0; color: var(--fg-primary); font: inherit; font-size: 14px; }
    .toolbar .search:focus-within, .toolbar select:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 0; }
    .toolbar select {
      height: 36px; padding: 0 8px; font: inherit; font-size: 14px; color: var(--fg-primary);
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
    }
    .ghost { height: 36px; padding: 0 10px; background: none; border: 0; color: var(--fg-secondary); font: inherit; font-size: 14px; cursor: pointer; border-radius: var(--radius-button); }
    .ghost:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .count { margin-left: auto; font-size: 13px; color: var(--fg-secondary); }
    .primary { box-shadow: none; }

    .table-wrap { background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-card); overflow-x: auto; }
    .rules-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .rules-table th {
      height: 36px; padding: 0 12px; text-align: left; font-weight: 500; font-size: 13px;
      color: var(--fg-secondary); border-bottom: 1px solid var(--border-primary); white-space: nowrap;
    }
    .rules-table td { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--border-primary); color: var(--fg-primary); }
    .rules-table tbody tr { cursor: pointer; }
    .rules-table tbody tr:last-child td { border-bottom: 0; }
    .rules-table tbody tr:hover { background: var(--bg-tertiary); }
    .rules-table tbody tr.off .rule-name, .rules-table tbody tr.off .type { color: var(--fg-secondary); }
    .name { white-space: nowrap; }
    .rule-name { font-weight: 500; }
    .ver { margin-left: 8px; font-size: 12px; color: var(--fg-muted); }
    .type { font-size: 13px; color: var(--fg-secondary); white-space: nowrap; }
    .cond { color: var(--fg-secondary); max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .date { font-size: 13px; color: var(--fg-secondary); white-space: nowrap; }
    .c-enabled { width: 80px; }
    .c-actions { width: 48px; text-align: right; }

    .state { display: flex; align-items: center; justify-content: center; gap: 12px; height: 120px; color: var(--fg-secondary);
      border: 1px dashed var(--border-secondary); border-radius: var(--radius-card); }
    mat-paginator { background: transparent; }
  `],
})
export class RulesComponent implements OnInit {
  private ruleService = inject(RuleService);
  private fb = inject(FormBuilder);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  rules = signal<DetectionRule[]>([]);
  isLoading = signal(false);
  toggleLoading = signal(false);
  totalRules = signal(0);
  pageSize = signal(20);
  currentPage = signal(1);
  selectedRule = signal<DetectionRule | null>(null);

  filterForm: FormGroup;

  constructor() {
    this.filterForm = this.fb.group({
      search: [''],
      eventType: [''],
      severity: [''],
      enabled: [''],
    });
    this.filterForm.valueChanges.pipe(debounceTime(250)).subscribe(() => this.applyFilters());
  }

  ngOnInit() {
    this.loadRules();
  }

  loadRules() {
    this.isLoading.set(true);

    const filters: RuleFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      ...this.filterForm.value,
      enabled: this.filterForm.value.enabled === '' ? undefined : this.filterForm.value.enabled === 'true',
    };

    this.ruleService.getRules(filters).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: (response) => {
        this.rules.set(response.data);
        this.totalRules.set(response.pagination.total);
      },
      error: () => {
        this.rules.set([]);
        this.totalRules.set(0);
      },
    });
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadRules();
  }

  clearFilters() {
    // valueChanges (debounced) triggers the reload
    this.filterForm.reset({
      search: '', eventType: '', severity: '', enabled: ''
    });
  }

  onPageChange(event: any) {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadRules();
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString();
  }

  formatConditions(conditions: DetectionRule['conditions'] | undefined): string {
    // MongoDB drops empty objects, so rules with no tunables arrive without it.
    if (!conditions) return 'Built-in logic';
    const parts: string[] = [];
    if (conditions.threshold) parts.push(`threshold: ${conditions.threshold}`);
    if (conditions.windowMinutes) parts.push(`window: ${conditions.windowMinutes}m`);
    if (conditions.timeRange?.start && conditions.timeRange?.end) {
      parts.push(`time: ${conditions.timeRange.start}-${conditions.timeRange.end}`);
    }
    if (conditions.uniqueSources) parts.push(`unique sources: ${conditions.uniqueSources}`);
    if (conditions.field && conditions.value !== undefined) parts.push(`${conditions.field}=${conditions.value}`);
    return parts.join(', ') || 'Custom';
  }

  toggleRule(rule: DetectionRule, enabled: boolean) {
    this.toggleLoading.set(true);
    this.ruleService.toggleStatus(rule._id, enabled).subscribe({
      next: () => {
        rule.enabled = enabled;
        this.snackBar.open(`Rule ${enabled ? 'enabled' : 'disabled'}`, 'Dismiss', { duration: 3000 });
        this.toggleLoading.set(false);
      },
      error: () => {
        this.toggleLoading.set(false);
        this.snackBar.open('Failed to update rule', 'Dismiss', { duration: 3000 });
        this.loadRules();
      },
    });
  }

  openRuleDialog(rule?: DetectionRule) {
    this.selectedRule.set(rule || null);
    this.dialog.open(RuleDialogComponent, {
      data: { rule: rule || null },
      width: '640px',
      maxWidth: '95vw',
      panelClass: 'rule-dialog',
    }).afterClosed().subscribe(result => {
      if (result) {
        this.loadRules();
      }
    });
  }

  editRule(rule: DetectionRule | null) {
    if (rule) this.openRuleDialog(rule);
  }

  duplicateRule(rule: DetectionRule | null) {
    if (!rule) return;
    const newRule: Partial<DetectionRule> = {
      ...rule,
      name: `${rule.name} (Copy)`,
      _id: undefined as any,
      version: 1,
      createdAt: undefined as any,
      updatedAt: undefined as any,
    };
    this.openRuleDialog(newRule as DetectionRule);
  }

  testRule(rule: DetectionRule | null) {
    if (!rule) return;
    // Open test dialog
    this.snackBar.open('Test rule functionality would open here', 'Dismiss', { duration: 3000 });
  }

  deleteRule(rule: DetectionRule | null) {
    if (!rule) return;
    if (confirm(`Delete rule "${rule.name}"?`)) {
      this.ruleService.deleteRule(rule._id).subscribe({
        next: () => {
          this.snackBar.open('Rule deleted', 'Dismiss', { duration: 3000 });
          this.loadRules();
        },
        error: () => {
          this.snackBar.open('Failed to delete rule', 'Dismiss', { duration: 3000 });
        },
      });
    }
  }
}
