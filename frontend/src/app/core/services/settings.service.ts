import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { ApiEnvelope, unwrap } from '../http/api';

export interface GeneralSettings {
  platformName: string;
  timezone: string;
  dateFormat: 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD/MM/YYYY';
}

export interface SecuritySettings {
  sessionTimeoutMinutes: number;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  passwordMinLength: number;
}

export interface RetentionSettings {
  eventsDays: number;
  alertsDays: number;
  incidentsDays: number;
  auditLogsDays: number;
  importsDays: number;
}

export interface AiSettings {
  enabled: boolean;
  apiUrl: string;
  model: string;
  apiKeySet: boolean;
  keySource: 'settings' | 'environment' | 'none';
  configured: boolean;
}

// Non-admins only receive `general`.
export interface PlatformSettings {
  general: GeneralSettings;
  security?: SecuritySettings;
  retention?: RetentionSettings;
  ai?: AiSettings;
}

export type SettingsSection = 'general' | 'security' | 'retention' | 'ai';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/settings';

  readonly settings = signal<PlatformSettings | null>(null);
  readonly platformName = computed(() => this.settings()?.general.platformName ?? 'CyberSentinel');
  readonly aiConfigured = computed(() => this.settings()?.ai?.configured ?? false);

  load(): Observable<PlatformSettings> {
    return this.http.get<ApiEnvelope<PlatformSettings>>(this.API_URL).pipe(
      unwrap(),
      tap((s) => this.settings.set(s))
    );
  }

  // Sends only the fields the form changed; the server returns the full document.
  update(section: SettingsSection, patch: object): Observable<PlatformSettings> {
    return this.http.patch<ApiEnvelope<PlatformSettings>>(`${this.API_URL}/${section}`, patch).pipe(
      unwrap(),
      tap((s) => this.settings.set(s))
    );
  }

  testAi(): Observable<{ ok: boolean; latencyMs: number }> {
    return this.http.post<ApiEnvelope<{ ok: boolean; latencyMs: number }>>(`${this.API_URL}/ai/test`, {}).pipe(unwrap());
  }
}
