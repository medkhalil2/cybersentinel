import { z } from 'zod';

export const createImportSchema = z.object({
  // File validation handled by multer middleware
});

export const getImportSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid import ID'),
  }),
});

export const listImportsSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    status: z.enum(['pending', 'processing', 'completed', 'failed', 'partial']).optional(),
    sourceType: z.enum(['jsonl', 'json', 'csv']).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    sortBy: z.enum(['filename', 'status', 'totalRecords', 'createdAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});