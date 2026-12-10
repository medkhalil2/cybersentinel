export interface Alert {
  _id: string;
  title: string;
  description: string;
  severity: 'informational' | 'low' | 'medium' | 'high' | 'critical';
  status: 'new' | 'acknowledged' | 'investigating' | 'resolved' | 'false_positive';
  ruleId: string | DetectionRule;
  eventIds: string[] | Event[];
  assignedTo?: string | User;
  firstSeen: string;
  lastSeen: string;
  notes: AlertNote[];
  aiExplanation?: string;
  aiGeneratedAt?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface DetectionRule {
  _id: string;
  name: string;
  description: string;
  eventType: string;
  conditions: Record<string, unknown>;
  severity: string;
  enabled: boolean;
}

export interface AlertNote {
  author: string | User;
  content: string;
  createdAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface AlertFilters {
  page?: number;
  limit?: number;
  status?: string;
  severity?: string;
  ruleId?: string;
  assignedTo?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface AlertStats {
  total: number;
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  topRules: Array<{ _id: string; count: number; name: string; severity: string }>;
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