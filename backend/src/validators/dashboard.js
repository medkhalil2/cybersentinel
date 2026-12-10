import { z } from 'zod';

export const dashboardSummarySchema = z.object({
  query: z.object({
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
  }),
});

export const dashboardTrendsSchema = z.object({
  query: z.object({
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    interval: z.enum(['hour', 'day', 'week', 'month']).default('day'),
    metric: z.enum(['events', 'alerts', 'incidents', 'severity']).default('events'),
  }),
});

export const reportSummarySchema = z.object({
  query: z.object({
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
  }),
});

export const auditLogsSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(50),
    actorId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    action: z.string().max(100).optional(),
    resourceType: z.string().max(50).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    sortBy: z.enum(['createdAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});