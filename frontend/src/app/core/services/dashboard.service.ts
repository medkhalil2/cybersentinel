import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { DashboardSummary, TrendsData, ReportData, AuditLog, AuditLogFilters, PaginatedResponse } from '../../shared/models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly API_URL = '/api/v1/dashboard';

  constructor(private http: HttpClient) {}

  // Get dashboard summary
  getSummary(filters: { startDate?: string; endDate?: string } = {}): Observable<DashboardSummary> {
    const params = this.buildParams(filters as Record<string, unknown>);
    return this.http.get<{ success: boolean; data: DashboardSummary }>(`${this.API_URL}/summary`, { params })
      .pipe(map((response) => response.data));
  }

  // Get trends data
  getTrends(filters: { startDate?: string; endDate?: string; interval?: string; metric?: string } = {}): Observable<TrendsData> {
    const params = this.buildParams(filters as Record<string, unknown>);
    return this.http.get<{ success: boolean; data: TrendsData }>(`${this.API_URL}/trends`, { params })
      .pipe(map((response) => response.data));
  }

  // Get full report data
  getReport(filters: { startDate?: string; endDate?: string } = {}): Observable<ReportData> {
    const params = this.buildParams(filters as Record<string, unknown>);
    return this.http.get<{ success: boolean; data: ReportData }>(`${this.API_URL}/reports/summary`, { params })
      .pipe(map((response) => response.data));
  }

  // Get HTML report
  getHtmlReport(filters: { startDate?: string; endDate?: string } = {}): Observable<string> {
    const params = this.buildParams(filters as Record<string, unknown>);
    return this.http.get(`${this.API_URL}/reports/html`, { params, responseType: 'text' });
  }

  // Get audit logs
  getAuditLogs(filters: AuditLogFilters = {}): Observable<PaginatedResponse<AuditLog>> {
    const params = this.buildParams(filters as Record<string, unknown>);
    return this.http.get<PaginatedResponse<AuditLog>>(`${this.API_URL}/audit-logs`, { params });
  }

  private buildParams(obj: Record<string, unknown>): Record<string, string> {
    const params: Record<string, string> = {};
    Object.entries(obj).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params[key] = String(value);
      }
    });
    return params;
  }
}