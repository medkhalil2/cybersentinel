export interface Event {
  _id: string;
  timestamp: string;
  source: string;
  eventType: string;
  severity: 'informational' | 'low' | 'medium' | 'high' | 'critical';
  username?: string;
  sourceIp?: string;
  hostname?: string;
  message: string;
  rawEvent: Record<string, unknown>;
  tags: string[];
  importId?: string;
  createdAt: string;
}

export interface EventFilters {
  page?: number;
  limit?: number;
  source?: string;
  eventType?: string;
  severity?: string;
  username?: string;
  sourceIp?: string;
  hostname?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  tags?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface EventStats {
  byType: Array<{ type: string; count: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  overTime: Array<{ period: string; count: number }>;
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