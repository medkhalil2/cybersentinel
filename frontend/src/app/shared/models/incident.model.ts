export interface Incident {
  _id: string;
  title: string;
  description: string;
  severity: 'informational' | 'low' | 'medium' | 'high' | 'critical';
  status: 'new' | 'under_investigation' | 'contained' | 'resolved';
  alertIds: string[] | Alert[];
  assignedTo?: string | User;
  timeline: TimelineEntry[];
  resolutionSummary?: string;
  aiSummary?: string;
  aiGeneratedAt?: string;
  closedAt?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Alert {
  _id: string;
  title: string;
  severity: string;
  status: string;
  firstSeen: string;
  lastSeen: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface TimelineEntry {
  _id?: string;
  timestamp: string;
  action: 'created' | 'status_changed' | 'alert_added' | 'alert_removed' | 'note_added' | 'assigned' | 'reassigned' | 'ai_summary_generated' | 'report_generated';
  performedBy?: string | User;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface IncidentFilters {
  page?: number;
  limit?: number;
  status?: string;
  severity?: string;
  assignedTo?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface IncidentStats {
  total: number;
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  avgResolutionTimeHours?: number;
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