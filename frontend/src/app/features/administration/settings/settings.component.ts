import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { PlatformSettings, SettingsSection, SettingsService } from '../../../core/services/settings.service';

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Africa/Casablanca',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
];

const days = [Validators.required, Validators.min(30), Validators.max(3650)];

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="settings-page">
      <nav class="subnav" aria-label="Settings sections">
        <button type="button" (click)="jump('general')">General</button>
        <button type="button" (click)="jump('security')">Security</button>
        <button type="button" (click)="jump('retention')">Data retention</button>
        <button type="button" (click)="jump('ai')">AI assistant</button>
      </nav>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="24"></mat-spinner></div>
      } @else {
        <div class="doc">
          <p class="lede">Platform behaviour. Every option on this page is enforced by the server.</p>

          <!-- General -->
          <section id="settings-general" class="block" aria-labelledby="h-general">
            <h2 id="h-general">General</h2>
            <p class="hint">Name and display preferences.</p>
            <form [formGroup]="generalForm" (ngSubmit)="save('general', generalForm)">
              <div class="row one">
                <mat-form-field appearance="outline">
                  <mat-label>Platform name</mat-label>
                  <input matInput formControlName="platformName" maxlength="60" />
                  <mat-error>Required</mat-error>
                </mat-form-field>
              </div>
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Timezone</mat-label>
                  <mat-select formControlName="timezone">
                    @for (tz of timezones; track tz) {
                      <mat-option [value]="tz">{{ tz }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Date format</mat-label>
                  <mat-select formControlName="dateFormat">
                    <mat-option value="YYYY-MM-DD">YYYY-MM-DD</mat-option>
                    <mat-option value="MM/DD/YYYY">MM/DD/YYYY</mat-option>
                    <mat-option value="DD/MM/YYYY">DD/MM/YYYY</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
              <div class="actions">
                <button mat-flat-button color="primary" type="submit" [disabled]="generalForm.invalid || saving() === 'general'">Save general</button>
              </div>
            </form>
          </section>

          <!-- Security -->
          <section id="settings-security" class="block" aria-labelledby="h-security">
            <h2 id="h-security">Security</h2>
            <p class="hint">Sessions, lockout and password policy. Applies to the next sign-in.</p>
            <form [formGroup]="securityForm" (ngSubmit)="save('security', securityForm)">
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Session timeout (minutes)</mat-label>
                  <input matInput type="number" formControlName="sessionTimeoutMinutes" min="15" max="1440" />
                  <mat-hint>How long an access token stays valid before it is silently renewed</mat-hint>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Password minimum length</mat-label>
                  <input matInput type="number" formControlName="passwordMinLength" min="8" max="64" />
                  <mat-hint>Checked when creating users and changing passwords</mat-hint>
                </mat-form-field>
              </div>
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Failed sign-ins before lockout</mat-label>
                  <input matInput type="number" formControlName="maxFailedAttempts" min="3" max="20" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Lockout duration (minutes)</mat-label>
                  <input matInput type="number" formControlName="lockoutMinutes" min="5" max="1440" />
                </mat-form-field>
              </div>
              <div class="actions">
                <button mat-flat-button color="primary" type="submit" [disabled]="securityForm.invalid || saving() === 'security'">Save security</button>
              </div>
            </form>
          </section>

          <!-- Retention -->
          <section id="settings-retention" class="block" aria-labelledby="h-retention">
            <h2 id="h-retention">Data retention</h2>
            <p class="hint">A purge runs on start and every 6 hours. Open alerts and incidents are never deleted.</p>
            <form [formGroup]="retentionForm" (ngSubmit)="save('retention', retentionForm)">
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Events (days)</mat-label>
                  <input matInput type="number" formControlName="eventsDays" min="30" max="3650" />
                  <mat-hint>Counted from import time</mat-hint>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Closed alerts (days)</mat-label>
                  <input matInput type="number" formControlName="alertsDays" min="30" max="3650" />
                </mat-form-field>
              </div>
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Resolved incidents (days)</mat-label>
                  <input matInput type="number" formControlName="incidentsDays" min="30" max="3650" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Audit log (days)</mat-label>
                  <input matInput type="number" formControlName="auditLogsDays" min="30" max="3650" />
                </mat-form-field>
              </div>
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Import records (days)</mat-label>
                  <input matInput type="number" formControlName="importsDays" min="30" max="3650" />
                </mat-form-field>
              </div>
              <div class="actions">
                <button mat-flat-button color="primary" type="submit" [disabled]="retentionForm.invalid || saving() === 'retention'">Save retention</button>
              </div>
            </form>
          </section>

          <!-- AI -->
          <section id="settings-ai" class="block" aria-labelledby="h-ai">
            <h2 id="h-ai">AI assistant</h2>
            <p class="hint">
              Any OpenAI-compatible chat completions endpoint. Without one, summaries use built-in templates and are labelled as such.
            </p>
            <form [formGroup]="aiForm" (ngSubmit)="save('ai', aiForm)">
              <p class="ai-status">
                <mat-icon aria-hidden="true">{{ ai()?.configured ? 'check' : 'info' }}</mat-icon>
                <span>{{ aiStatus() }}</span>
              </p>
              <div class="row one">
                <mat-form-field appearance="outline">
                  <mat-label>API URL</mat-label>
                  <input matInput formControlName="apiUrl" placeholder="https://api.openai.com/v1/chat/completions" />
                  <mat-error>Enter a full http(s) URL</mat-error>
                </mat-form-field>
              </div>
              <div class="row">
                <mat-form-field appearance="outline">
                  <mat-label>Model</mat-label>
                  <input matInput formControlName="model" placeholder="gpt-4o-mini" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>API key</mat-label>
                  <input
                    matInput
                    type="password"
                    formControlName="apiKey"
                    autocomplete="new-password"
                    [placeholder]="ai()?.apiKeySet ? 'Stored. Type to replace' : 'Paste key'"
                  />
                  <mat-hint>Encrypted at rest. Never sent back to the browser.</mat-hint>
                </mat-form-field>
              </div>
              <div class="row one toggle">
                <mat-slide-toggle formControlName="enabled" color="primary">
                  <span class="toggle-label">Use the AI assistant when configured</span>
                </mat-slide-toggle>
              </div>
              <div class="actions">
                @if (ai()?.keySource === 'settings') {
                  <button mat-button type="button" (click)="clearKey()">Remove stored key</button>
                }
                <button mat-stroked-button type="button" (click)="testAi()" [disabled]="testing() || !ai()?.configured">
                  {{ testing() ? 'Testing…' : 'Test saved connection' }}
                </button>
                <button mat-flat-button color="primary" type="submit" [disabled]="aiForm.invalid || saving() === 'ai'">Save AI settings</button>
              </div>
            </form>
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      --mat-form-field-container-height: 40px;
      --mat-form-field-container-vertical-padding: 8px;
      --mdc-outlined-text-field-container-shape: 4px;
    }
    .settings-page { display: grid; grid-template-columns: 160px minmax(0, 640px); gap: 32px; padding: 16px 24px; align-items: start; }
    .loading { display: grid; place-items: center; padding: 48px; grid-column: 2; }

    .subnav { position: sticky; top: 16px; display: flex; flex-direction: column; gap: 2px; }
    .subnav button {
      text-align: left; height: 32px; padding: 0 10px; background: none; border: 0; border-radius: var(--radius-button);
      font: inherit; font-size: 14px; color: var(--fg-secondary); cursor: pointer;
    }
    .subnav button:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .subnav button:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 0; }

    .lede { margin: 0 0 16px; color: var(--fg-secondary); font-size: 14px; }
    .block { padding: 20px 0; border-top: 1px solid var(--border-primary); scroll-margin-top: 16px; }
    .block:first-of-type { border-top: 0; padding-top: 4px; }
    .block h2 { margin: 0 0 4px; font-size: 16px; font-weight: 600; color: var(--fg-primary); }
    .hint { margin: 0 0 16px; font-size: 14px; color: var(--fg-secondary); }

    .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; }
    .row.one { grid-template-columns: minmax(0, 1fr); }
    .row.toggle { margin-bottom: 12px; }
    .row mat-form-field { width: 100%; }
    .actions { display: flex; gap: 8px; justify-content: flex-start; margin-top: 8px; }
    .actions button[mat-flat-button] { box-shadow: none; }

    .ai-status { display: flex; align-items: center; gap: 8px; margin: 0 0 16px; font-size: 14px; color: var(--fg-secondary); }
    .ai-status mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .toggle-label { font-size: 14px; color: var(--fg-primary); }
    mat-hint, .mat-mdc-form-field-hint { font-size: 13px; }

    @media (max-width: 800px) {
      .settings-page { grid-template-columns: minmax(0, 1fr); }
      .subnav { position: static; flex-direction: row; flex-wrap: wrap; }
      .loading { grid-column: 1; }
      .row { grid-template-columns: minmax(0, 1fr); }
    }
  `],
})
export class SettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly settingsService = inject(SettingsService);

  readonly timezones = TIMEZONES;
  readonly loading = signal(true);
  readonly saving = signal<SettingsSection | null>(null);
  readonly testing = signal(false);

  readonly ai = () => this.settingsService.settings()?.ai;

  readonly generalForm: FormGroup = this.fb.group({
    platformName: ['', [Validators.required, Validators.maxLength(60)]],
    timezone: ['UTC'],
    dateFormat: ['YYYY-MM-DD'],
  });

  readonly securityForm: FormGroup = this.fb.group({
    sessionTimeoutMinutes: [60, [Validators.required, Validators.min(15), Validators.max(1440)]],
    maxFailedAttempts: [5, [Validators.required, Validators.min(3), Validators.max(20)]],
    lockoutMinutes: [15, [Validators.required, Validators.min(5), Validators.max(1440)]],
    passwordMinLength: [12, [Validators.required, Validators.min(8), Validators.max(64)]],
  });

  readonly retentionForm: FormGroup = this.fb.group({
    eventsDays: [365, days],
    alertsDays: [730, days],
    incidentsDays: [1095, days],
    auditLogsDays: [365, days],
    importsDays: [90, days],
  });

  readonly aiForm: FormGroup = this.fb.group({
    apiUrl: ['', [Validators.pattern(/^$|^https?:\/\/\S+$/)]],
    model: [''],
    apiKey: [''],
    enabled: [true],
  });

  jump(section: string) {
    document.getElementById(`settings-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngOnInit() {
    this.settingsService.load().subscribe({
      next: (settings) => {
        this.patchForms(settings);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  aiStatus(): string {
    const ai = this.ai();
    if (!ai) return '';
    if (!ai.apiKeySet) return 'No API key. Template summaries are in use.';
    if (!ai.enabled) return 'Configured but switched off.';
    if (!ai.apiUrl) return 'Key stored, but no API URL yet.';
    return `Ready. Key from ${ai.keySource === 'environment' ? 'the server environment' : 'these settings'}.`;
  }

  save(section: SettingsSection, form: FormGroup) {
    if (form.invalid) return;
    const patch = { ...form.getRawValue() };
    // An untouched key field means "keep the stored key".
    if (section === 'ai' && !patch.apiKey) delete patch.apiKey;

    this.saving.set(section);
    this.settingsService.update(section, patch).subscribe({
      next: (settings) => {
        this.patchForms(settings);
        this.saving.set(null);
        this.snackBar.open('Settings saved', 'Dismiss', { duration: 3000 });
      },
      error: () => this.saving.set(null),
    });
  }

  clearKey() {
    this.saving.set('ai');
    this.settingsService.update('ai', { clearApiKey: true }).subscribe({
      next: (settings) => {
        this.patchForms(settings);
        this.saving.set(null);
        this.snackBar.open('Stored API key removed', 'Dismiss', { duration: 3000 });
      },
      error: () => this.saving.set(null),
    });
  }

  testAi() {
    this.testing.set(true);
    this.settingsService.testAi().subscribe({
      next: (result) => {
        this.testing.set(false);
        this.snackBar.open(`Connection OK (${result.latencyMs} ms)`, 'Dismiss', { duration: 4000 });
      },
      error: (err: HttpErrorResponse) => {
        this.testing.set(false);
        // The shared error interceptor already surfaced the server's reason.
        if (err.status === 0) this.snackBar.open('Server unreachable', 'Dismiss', { duration: 4000 });
      },
    });
  }

  private patchForms(settings: PlatformSettings) {
    this.generalForm.patchValue(settings.general);
    if (settings.security) this.securityForm.patchValue(settings.security);
    if (settings.retention) this.retentionForm.patchValue(settings.retention);
    if (settings.ai) {
      const { apiUrl, model, enabled } = settings.ai;
      this.aiForm.reset({ apiUrl, model, enabled, apiKey: '' });
    }
  }
}
