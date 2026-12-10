export interface Import {
  _id: string;
  filename: string;
  sourceType: 'jsonl' | 'json' | 'csv';
  uploadedBy: string | User;
  totalRecords: number;
  acceptedRecords: number;
  rejectedRecords: number;
  duplicateRecords: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  errors: ImportError[];
  fileSize: number;
  processingTimeMs: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface ImportError {
  line: number;
  message: string;
  rawData?: Record<string, unknown>;
}

export interface ImportFilters {
  page?: number;
  limit?: number;
  status?: string;
  sourceType?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ImportResponse {
  importId: string;
  filename: string;
  totalRecords: number;
  acceptedRecords: number;
  rejectedRecords: number;
  duplicateRecords: number;
  alertsGenerated: number;
  processingTimeMs: number;
  errors: ImportError[];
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