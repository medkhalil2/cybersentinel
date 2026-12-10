import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Alert, AlertFilters, AlertStats, PaginatedResponse } from '../../shared/models/alert.model';
import { Incident } from '../../shared/models/incident.model';
import { ApiEnvelope, toParams, unwrap } from '../http/api';

export type AiSource = 'ai' | 'template';

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/alerts';

  getAlerts(filters: AlertFilters = {}): Observable<PaginatedResponse<Alert>> {
    return this.http.get<PaginatedResponse<Alert>>(this.API_URL, { params: toParams(filters) });
  }

  getAlert(id: string): Observable<Alert> {
    return this.http.get<ApiEnvelope<Alert>>(`${this.API_URL}/${id}`).pipe(unwrap());
  }

  updateAlert(id: string, data: Partial<Alert>): Observable<Alert> {
    return this.http.patch<ApiEnvelope<Alert>>(`${this.API_URL}/${id}`, data).pipe(unwrap());
  }

  addNote(id: string, content: string): Observable<Alert> {
    return this.http.post<ApiEnvelope<Alert>>(`${this.API_URL}/${id}/notes`, { content }).pipe(unwrap());
  }

  getStats(filters: { startDate?: string; endDate?: string } = {}): Observable<AlertStats> {
    return this.http.get<ApiEnvelope<AlertStats>>(`${this.API_URL}/stats`, { params: toParams(filters) }).pipe(unwrap());
  }

  explainAlert(id: string): Observable<{ explanation: string; source: AiSource }> {
    return this.http
      .post<ApiEnvelope<{ explanation: string; source: AiSource }>>(`${this.API_URL}/${id}/explain`, {})
      .pipe(unwrap());
  }

  createIncident(id: string, data: { title: string; description: string; severity?: string }): Observable<Incident> {
    return this.http.post<ApiEnvelope<Incident>>(`${this.API_URL}/${id}/create-incident`, data).pipe(unwrap());
  }
}
