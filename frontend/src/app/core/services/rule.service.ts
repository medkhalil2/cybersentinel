import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DetectionRule, RuleFilters, PaginatedResponse, TestRuleRequest, TestRuleResponse } from '../../shared/models/rule.model';
import { ApiEnvelope, toParams, unwrap } from '../http/api';

@Injectable({ providedIn: 'root' })
export class RuleService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/rules';

  getRules(filters: RuleFilters = {}): Observable<PaginatedResponse<DetectionRule>> {
    return this.http.get<PaginatedResponse<DetectionRule>>(this.API_URL, { params: toParams(filters) });
  }

  getRule(id: string): Observable<DetectionRule> {
    return this.http.get<ApiEnvelope<DetectionRule>>(`${this.API_URL}/${id}`).pipe(unwrap());
  }

  createRule(data: Partial<DetectionRule>): Observable<DetectionRule> {
    return this.http.post<ApiEnvelope<DetectionRule>>(this.API_URL, data).pipe(unwrap());
  }

  updateRule(id: string, data: Partial<DetectionRule>): Observable<DetectionRule> {
    return this.http.patch<ApiEnvelope<DetectionRule>>(`${this.API_URL}/${id}`, data).pipe(unwrap());
  }

  toggleStatus(id: string, enabled: boolean): Observable<DetectionRule> {
    return this.http.patch<ApiEnvelope<DetectionRule>>(`${this.API_URL}/${id}/status`, { enabled }).pipe(unwrap());
  }

  deleteRule(id: string): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }

  testRule(data: TestRuleRequest): Observable<TestRuleResponse> {
    return this.http.post<ApiEnvelope<TestRuleResponse>>(`${this.API_URL}/test`, data).pipe(unwrap());
  }
}
