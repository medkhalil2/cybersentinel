import { Component, inject, signal, computed, OnInit, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RuleService } from '../../core/services/rule.service';
import { DetectionRule } from '../../shared/models/rule.model';

interface RuleDialogData {
  rule: DetectionRule | null;
}

@Component({
  selector: 'app-rule-dialog',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="rule-dialog">
      <div class="dialog-header">
        <h1 mat-dialog-title>{{ isEditing() ? 'Edit Detection Rule' : 'Create Detection Rule' }}</h1>
        <button mat-icon-button (click)="close()" aria-label="Close dialog">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-dialog-content class="dialog-content">
        <form [formGroup]="ruleForm" (ngSubmit)="onSubmit()" class="rule-form">
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Rule Name</mat-label>
              <input matInput formControlName="name" placeholder="Enter rule name" required />
              @if (ruleForm.get('name')?.hasError('required')) {
                <mat-error>Name is required</mat-error>
              }
              @if (ruleForm.get('name')?.hasError('minlength')) {
                <mat-error>Name must be at least 2 characters</mat-error>
              }
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Description</mat-label>
              <textarea matInput formControlName="description" rows="3" placeholder="Describe what this rule detects" required></textarea>
              @if (ruleForm.get('description')?.hasError('required')) {
                <mat-error>Description is required</mat-error>
              }
              @if (ruleForm.get('description')?.hasError('minlength')) {
                <mat-error>Description must be at least 10 characters</mat-error>
              }
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline">
              <mat-label>Event Type</mat-label>
              <mat-select formControlName="eventType" required>
                <mat-option value="authentication_failure">Authentication Failure</mat-option>
                <mat-option value="authentication_success">Authentication Success</mat-option>
                <mat-option value="privilege_escalation">Privilege Escalation</mat-option>
                <mat-option value="access_denied">Access Denied</mat-option>
                <mat-option value="file_access">File Access</mat-option>
                <mat-option value="network_connection">Network Connection</mat-option>
                <mat-option value="web_request">Web Request</mat-option>
                <mat-option value="custom">Custom...</mat-option>
              </mat-select>
              @if (ruleForm.get('eventType')?.hasError('required')) {
                <mat-error>Event type is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Severity</mat-label>
              <mat-select formControlName="severity" required>
                <mat-option value="critical">Critical</mat-option>
                <mat-option value="high">High</mat-option>
                <mat-option value="medium">Medium</mat-option>
                <mat-option value="low">Low</mat-option>
                <mat-option value="informational">Informational</mat-option>
              </mat-select>
              @if (ruleForm.get('severity')?.hasError('required')) {
                <mat-error>Severity is required</mat-error>
              }
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Detection Logic</mat-label>
              <mat-select formControlName="detector">
                @for (d of detectors; track d.id) {
                  <mat-option [value]="d.id">{{ d.label }}</mat-option>
                }
              </mat-select>
              <mat-hint>The logic this rule runs. The name is only a label.</mat-hint>
            </mat-form-field>
          </div>

          @if (ruleForm.value.detector === 'field_match') {
            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Event Field</mat-label>
                <input matInput formControlName="field" placeholder="e.g., username" />
                <mat-hint>Leave empty to match every event of the type</mat-hint>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Must Equal</mat-label>
                <input matInput formControlName="value" placeholder="e.g., root" />
              </mat-form-field>
            </div>
          }

          <div class="form-section">
            <h3>Detection Conditions</h3>
            
            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Threshold</mat-label>
                <input matInput type="number" formControlName="threshold" min="1" placeholder="e.g., 5" />
                <mat-hint>Number of events to trigger</mat-hint>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Time Window (minutes)</mat-label>
                <input matInput type="number" formControlName="windowMinutes" min="1" placeholder="e.g., 10" />
                <mat-hint>Time window for threshold</mat-hint>
              </mat-form-field>
            </div>

            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Time Range Start (HH:mm)</mat-label>
                <input matInput formControlName="timeStart" placeholder="22:00" />
                <mat-hint>Start of unusual hours (optional)</mat-hint>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Time Range End (HH:mm)</mat-label>
                <input matInput formControlName="timeEnd" placeholder="06:00" />
                <mat-hint>End of unusual hours (optional)</mat-hint>
              </mat-form-field>
            </div>

            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Unique Sources Threshold</mat-label>
                <input matInput type="number" formControlName="uniqueSources" min="1" placeholder="e.g., 3" />
                <mat-hint>Number of unique IPs/hosts (optional)</mat-hint>
              </mat-form-field>
            </div>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Investigation Notes</mat-label>
              <textarea matInput formControlName="investigationNotes" rows="3" placeholder="Guidance for analysts investigating this alert"></textarea>
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-slide-toggle formControlName="enabled" color="primary">
              <span class="toggle-label">Enable this rule</span>
            </mat-slide-toggle>
          </div>
        </form>
      </mat-dialog-content>

      <mat-dialog-actions align="end" class="dialog-actions">
        <button mat-button (click)="close()">Cancel</button>
        <button mat-raised-button color="primary" (click)="onSubmit()" [disabled]="ruleForm.invalid || isSubmitting()">
          @if (isSubmitting()) {
            <mat-spinner diameter="20"></mat-spinner>
          } @else {
            <span>{{ isEditing() ? 'Update Rule' : 'Create Rule' }}</span>
          }
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .cdk-overlay-pane.rule-dialog {
      --mdc-dialog-container-shape: 12px;
      --mdc-dialog-container-elevation-shadow: none;
      --mat-form-field-container-height: 40px;
      --mat-form-field-container-vertical-padding: 8px;
      --mdc-outlined-text-field-container-shape: 4px;
    }
    .cdk-overlay-pane.rule-dialog .mat-mdc-dialog-surface {
      background: var(--bg-secondary);
      border: 1px solid var(--border-secondary);
      box-shadow: none;
    }
    .rule-dialog .dialog-header {
      display: flex; align-items: center; justify-content: space-between;
      height: 48px; padding: 0 8px 0 20px; border-bottom: 1px solid var(--border-primary);
    }
    .rule-dialog .dialog-header h1 { margin: 0; padding: 0; font-size: 16px; font-weight: 600; color: var(--fg-primary); }
    .rule-dialog .dialog-header h1::before { display: none; }
    .rule-dialog .dialog-content { padding: 0; max-height: 70vh; overflow: auto; }
    .rule-dialog .rule-form { padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; }
    .rule-dialog .form-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .rule-dialog .form-row .full-width { grid-column: 1 / -1; }
    .rule-dialog .full-width { width: 100%; }
    .rule-dialog .form-section { padding: 12px 0 4px; margin: 4px 0; border-top: 1px solid var(--border-primary); border-bottom: 1px solid var(--border-primary); }
    .rule-dialog .form-section h3 { margin: 0 0 12px; font-size: 14px; font-weight: 600; color: var(--fg-primary); }
    .rule-dialog .toggle-label { font-size: 14px; color: var(--fg-primary); }
    .rule-dialog .dialog-actions { padding: 12px 20px; border-top: 1px solid var(--border-primary); gap: 8px; }
    .rule-dialog .mat-mdc-form-field-subscript-wrapper { font-size: 13px; }
  `],
})
export class RuleDialogComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<RuleDialogComponent>);
  private data = inject<RuleDialogData>(MAT_DIALOG_DATA);
  private ruleService = inject(RuleService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  ruleForm: FormGroup;
  readonly detectors = [
    { id: 'field_match', label: 'Match events by field (generic)' },
    { id: 'repeated_failures', label: 'Repeated failures within a window' },
    { id: 'success_after_failures', label: 'Success after repeated failures' },
    { id: 'unusual_login_time', label: 'Activity outside normal hours' },
    { id: 'disabled_account_activity', label: 'Disabled or locked account activity' },
    { id: 'unusual_volume', label: 'Unusual event volume per source' },
    { id: 'privileged_change', label: 'Privileged account change' },
    { id: 'new_source', label: 'Account seen from a new source' },
  ];
  isSubmitting = signal(false);

  isEditing = computed(() => !!this.data.rule);

  constructor() {
    this.ruleForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
      eventType: ['', Validators.required],
      severity: ['medium', Validators.required],
      threshold: [null, [Validators.min(1)]],
      windowMinutes: [null, [Validators.min(1)]],
      timeStart: [''],
      timeEnd: [''],
      uniqueSources: [null, [Validators.min(1)]],
      detector: ['field_match'],
      field: [''],
      value: [''],
      investigationNotes: ['', [Validators.maxLength(2000)]],
      enabled: [true],
    });
  }

  ngOnInit() {
    if (this.data.rule) {
      const rule = this.data.rule;
      this.ruleForm.patchValue({
        name: rule.name,
        description: rule.description,
        eventType: rule.eventType,
        severity: rule.severity,
        detector: rule.detector,
        field: rule.conditions.field,
        value: rule.conditions.value,
        threshold: rule.conditions.threshold,
        windowMinutes: rule.conditions.windowMinutes,
        timeStart: rule.conditions.timeRange?.start,
        timeEnd: rule.conditions.timeRange?.end,
        uniqueSources: rule.conditions.uniqueSources,
        investigationNotes: rule.investigationNotes,
        enabled: rule.enabled,
      });
    }
  }

  onSubmit() {
    if (this.ruleForm.invalid) return;
    
    this.isSubmitting.set(true);
    
    const formValue = this.ruleForm.value;
    const ruleData: Partial<DetectionRule> = {
      name: formValue.name,
      description: formValue.description,
      eventType: formValue.eventType,
      severity: formValue.severity,
      detector: formValue.detector,
      conditions: {
        // Keep keys the form has no input for (disabledIndicators, privilegedKeywords, ...)
        ...this.data.rule?.conditions,
        threshold: formValue.threshold ?? undefined,
        windowMinutes: formValue.windowMinutes ?? undefined,
        timeRange: formValue.timeStart && formValue.timeEnd ? {
          ...this.data.rule?.conditions.timeRange,
          start: formValue.timeStart,
          end: formValue.timeEnd,
        } : undefined,
        uniqueSources: formValue.uniqueSources ?? undefined,
        field: formValue.detector === 'field_match' && formValue.field ? formValue.field : undefined,
        value: formValue.detector === 'field_match' && formValue.field ? formValue.value : undefined,
      },
      investigationNotes: formValue.investigationNotes,
      enabled: formValue.enabled,
    };

    const request = this.isEditing() 
      ? this.ruleService.updateRule(this.data.rule!._id, ruleData)
      : this.ruleService.createRule(ruleData);

    request.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.snackBar.open(this.isEditing() ? 'Rule updated' : 'Rule created', 'Dismiss', { duration: 3000 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.snackBar.open(err.error?.error || 'Failed to save rule', 'Dismiss', { duration: 3000 });
      },
    });
  }

  close() {
    this.dialogRef.close(false);
  }
}