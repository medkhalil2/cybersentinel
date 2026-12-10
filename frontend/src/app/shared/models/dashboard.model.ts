export interface DashboardSummary {
  summary: {
    totalEvents: number;
    totalAlerts: number;
    criticalAlerts: number;
    highAlerts: number;
    openIncidents: number;
    activeRules: number;
  };
  alertsBySeverity: Record<string, number>;
  eventsByType: Array<{ eventType: string; count: number }>;
  alertsOverTime: Array<{ date: string; count: number }>;
  topRules: Array<{ _id: string; count: number; name: string; severity: string }>;
  recentImports: Array<{
    _id: string;
    filename: string;
    sourceType: string;
    totalRecords: number;
    acceptedRecords: number;
    rejectedRecords: number;
    status: string;
    createdAt: string;
  }>;
}

export interface TrendsData {
  dates: string[];
  values: number[];
  series?: Array<{ name: string; data: number[] }>;
}

export interface ReportData {
  generatedAt: string;
  period: { startDate?: string; endDate?: string };
  summary: DashboardSummary['summary'];
  events: {
    byType: Array<{ type: string; count: number }>;
    bySource: Array<{ source: string; count: number }>;
    bySeverity: Array<{ severity: string; count: number }>;
    topSources: Array<{ sourceIp: string; count: number }>;
    topUsers: Array<{ username: string; count: number }>;
  };
  alerts: {
    bySeverity: Array<{ severity: string; count: number }>;
    byStatus: Array<{ status: string; count: number }>;
    topRules: Array<{ _id: string; count: number; name: string; severity: string }>;
  };
  incidents: {
    byStatus: Array<{ status: string; count: number }>;
    bySeverity: Array<{ severity: string; count: number }>;
    recent: Array<{
      _id: string;
      title: string;
      severity: string;
      status: string;
      createdAt: string;
      alertIds: Array<{ _id: string; title: string; severity: string }>;
    }>;
  };
}

export interface AuditLog {
  _id: string;
  actorId: string | User;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  actorId?: string;
  action?: string;
  resourceType?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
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