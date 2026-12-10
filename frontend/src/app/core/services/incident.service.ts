import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Incident, IncidentFilters, IncidentStats, PaginatedResponse } from '../../shared/models/incident.model';
import { ApiEnvelope, toParams, unwrap } from '../http/api';
import { AiSource } from './alert.service';

@Injectable({ providedIn: 'root' })
export class IncidentService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/incidents';

  getIncidents(filters: IncidentFilters = {}): Observable<PaginatedResponse<Incident>> {
    return this.http.get<PaginatedResponse<Incident>>(this.API_URL, { params: toParams(filters) });
  }

  getIncident(id: string): Observable<Incident> {
    return this.http.get<ApiEnvelope<Incident>>(`${this.API_URL}/${id}`).pipe(unwrap());
  }

  createIncident(data: Partial<Incident>): Observable<Incident> {
    return this.http.post<ApiEnvelope<Incident>>(this.API_URL, data).pipe(unwrap());
  }

  updateIncident(id: string, data: Partial<Incident>): Observable<Incident> {
    return this.http.patch<ApiEnvelope<Incident>>(`${this.API_URL}/${id}`, data).pipe(unwrap());
  }

  addNote(id: string, content: string): Observable<Incident> {
    return this.http.post<ApiEnvelope<Incident>>(`${this.API_URL}/${id}/notes`, { content }).pipe(unwrap());
  }

  addAlerts(id: string, alertIds: string[]): Observable<Incident> {
    return this.http.post<ApiEnvelope<Incident>>(`${this.API_URL}/${id}/alerts`, { alertIds }).pipe(unwrap());
  }

  removeAlert(id: string, alertId: string): Observable<Incident> {
    return this.http.delete<ApiEnvelope<Incident>>(`${this.API_URL}/${id}/alerts/${alertId}`).pipe(unwrap());
  }

  getStats(filters: { startDate?: string; endDate?: string } = {}): Observable<IncidentStats> {
    return this.http.get<ApiEnvelope<IncidentStats>>(`${this.API_URL}/stats`, { params: toParams(filters) }).pipe(unwrap());
  }

  summarize(id: string): Observable<{ summary: string; source: AiSource }> {
    return this.http
      .post<ApiEnvelope<{ summary: string; source: AiSource }>>(`${this.API_URL}/${id}/summarize`, {})
      .pipe(unwrap());
  }
}
