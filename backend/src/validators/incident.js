import { z } from 'zod';

export const createIncidentSchema = z.object({
  body: z.object({
    title: z.string().min(5, 'Title must be at least 5 characters').max(200).trim(),
    description: z.string().min(10, 'Description must be at least 10 characters').max(5000).trim(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).default('medium'),
    status: z.enum(['new', 'under_investigation', 'contained', 'resolved']).default('new'),
    alertIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).min(1, 'At least one alert is required').optional(),
    assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).nullable().optional(),
  }),
});

export const updateIncidentSchema = z.object({
  body: z.object({
    title: z.string().min(5).max(200).trim().optional(),
    description: z.string().min(10).max(5000).trim().optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    status: z.enum(['new', 'under_investigation', 'contained', 'resolved']).optional(),
    assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).nullable().optional(),
    resolutionSummary: z.string().max(5000).trim().optional(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
  }),
});

export const addIncidentNoteSchema = z.object({
  body: z.object({
    content: z.string().min(1, 'Note content is required').max(2000).trim(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
  }),
});

export const addAlertToIncidentSchema = z.object({
  body: z.object({
    alertIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).min(1, 'At least one alert ID is required'),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
  }),
});

export const removeAlertFromIncidentSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
    alertId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid alert ID'),
  }),
});

export const getIncidentSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
  }),
});

export const listIncidentsSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    status: z.enum(['new', 'under_investigation', 'contained', 'resolved']).optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    search: z.string().max(200).optional(),
    sortBy: z.enum(['title', 'severity', 'status', 'createdAt', 'updatedAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const summarizeIncidentSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ID'),
  }),
});