export interface DetectionRule {
  _id: string;
  name: string;
  description: string;
  eventType: string;
  detector: string;
  conditions: RuleConditions;
  severity: 'informational' | 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  version: number;
  investigationNotes?: string;
  createdBy?: string | User;
  createdAt: string;
  updatedAt: string;
}

export interface RuleConditions {
  threshold?: number;
  windowMinutes?: number;
  timeRange?: {
    start: string;
    end: string;
    timezone?: string;
  };
  uniqueSources?: number;
  field?: string;
  value?: unknown;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface RuleFilters {
  page?: number;
  limit?: number;
  eventType?: string;
  severity?: string;
  enabled?: boolean;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface TestRuleRequest {
  ruleConfig: Partial<DetectionRule>;
  sampleEvents: Array<Record<string, unknown>>;
}

export interface TestRuleResponse {
  matched: number;
  events: Array<Record<string, unknown>>;
  wouldTrigger: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}