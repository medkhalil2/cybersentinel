import { z } from 'zod';

export const updateAlertSchema = z.object({
  body: z.object({
    status: z.enum(['new', 'acknowledged', 'investigating', 'resolved', 'false_positive']).optional(),
    assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).nullable().optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});

export const addAlertNoteSchema = z.object({
  body: z.object({
    content: z.string().min(1, 'Note content is required').max(2000).trim(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});

export const getAlertSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});

export const listAlertsSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    status: z.enum(['new', 'acknowledged', 'investigating', 'resolved', 'false_positive']).optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    ruleId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    search: z.string().max(200).optional(),
    sortBy: z.enum(['firstSeen', 'lastSeen', 'severity', 'status', 'createdAt', 'updatedAt']).default('firstSeen'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const explainAlertSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});

export const createIncidentFromAlertSchema = z.object({
  body: z.object({
    title: z.string().min(5, 'Title must be at least 5 characters').max(200).trim(),
    description: z.string().min(10, 'Description must be at least 10 characters').max(5000).trim(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});