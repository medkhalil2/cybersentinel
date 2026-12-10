import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Event, EventFilters, EventStats, PaginatedResponse } from '../../shared/models/event.model';
import { Import, ImportFilters, ImportResponse, PaginatedResponse as ImportPaginatedResponse } from '../../shared/models/import.model';
import { ApiEnvelope, toParams, unwrap } from '../http/api';

@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/imports';

  importLog(file: File): Observable<ImportResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ApiEnvelope<ImportResponse>>(this.API_URL, formData).pipe(unwrap());
  }

  getImports(filters: ImportFilters = {}): Observable<ImportPaginatedResponse<Import>> {
    return this.http.get<ImportPaginatedResponse<Import>>(this.API_URL, { params: toParams(filters) });
  }

  getImport(id: string): Observable<Import> {
    return this.http.get<ApiEnvelope<Import>>(`${this.API_URL}/${id}`).pipe(unwrap());
  }

  getEvents(filters: EventFilters = {}): Observable<PaginatedResponse<Event>> {
    return this.http.get<PaginatedResponse<Event>>(`${this.API_URL}/events`, { params: toParams(filters) });
  }

  getEvent(id: string): Observable<Event> {
    return this.http.get<ApiEnvelope<Event>>(`${this.API_URL}/events/${id}`).pipe(unwrap());
  }

  getEventFacets(): Observable<{ sources: string[]; eventTypes: string[] }> {
    return this.http
      .get<ApiEnvelope<{ sources: string[]; eventTypes: string[] }>>(`${this.API_URL}/events/facets`)
      .pipe(unwrap());
  }

  getEventStats(filters: { startDate?: string; endDate?: string; groupBy?: string } = {}): Observable<EventStats> {
    return this.http.get<ApiEnvelope<EventStats>>(`${this.API_URL}/events/stats`, { params: toParams(filters) }).pipe(unwrap());
  }
}
