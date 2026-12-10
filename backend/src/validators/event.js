import { z } from 'zod';

export const getEventSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid event ID'),
  }),
});

export const listEventsSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(50),
    source: z.string().max(50).optional(),
    eventType: z.string().max(50).optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    username: z.string().max(100).optional(),
    sourceIp: z.string().max(45).optional(),
    hostname: z.string().max(255).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    search: z.string().max(200).optional(),
    tags: z.string().optional(), // comma-separated
    sortBy: z.enum(['timestamp', 'source', 'eventType', 'severity', 'username', 'createdAt']).default('timestamp'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const eventStatsSchema = z.object({
  query: z.object({
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    groupBy: z.enum(['hour', 'day', 'week', 'month']).default('day'),
  }),
});