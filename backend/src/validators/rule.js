import { z } from 'zod';
import { DETECTORS } from '../config/detectors.js';

// Rule types carry extra keys (disabledIndicators, privilegedKeywords, ...),
// so unknown condition fields must pass through instead of being stripped.
const ruleConditions = z.object({
  threshold: z.number().min(1).optional(),
  windowMinutes: z.number().min(1).optional(),
  timeRange: z.object({
    start: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    end: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    timezone: z.string().optional(),
  }).optional(),
  uniqueSources: z.number().min(1).optional(),
  field: z.string().max(50).optional(),
  value: z.unknown().optional(),
}).passthrough();

export const testRuleSchema = z.object({
  body: z.object({
    ruleConfig: z.object({
      name: z.string().max(100).optional(),
      eventType: z.string().min(1).max(50),
      conditions: ruleConditions,
      severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
      detector: z.enum(DETECTORS).default('field_match'),
    }),
    sampleEvents: z.array(z.record(z.unknown())).min(1).max(1000),
  }),
});

export const createRuleSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(100).trim(),
    description: z.string().min(10, 'Description must be at least 10 characters').max(500).trim(),
    eventType: z.string().min(1).max(50).trim(),
    conditions: ruleConditions,
    detector: z.enum(DETECTORS).default('field_match'),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']),
    enabled: z.boolean().default(true),
    investigationNotes: z.string().max(2000).trim().optional(),
  }),
});

export const updateRuleSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).trim().optional(),
    description: z.string().min(10).max(500).trim().optional(),
    eventType: z.string().min(1).max(50).trim().optional(),
    conditions: ruleConditions.optional(),
    detector: z.enum(DETECTORS).optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    enabled: z.boolean().optional(),
    investigationNotes: z.string().max(2000).trim().optional(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid rule ID'),
  }),
});

export const toggleRuleStatusSchema = z.object({
  body: z.object({
    enabled: z.boolean(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid rule ID'),
  }),
});

export const getRuleSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid rule ID'),
  }),
});

export const listRulesSchema = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    eventType: z.string().max(50).optional(),
    severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
    enabled: z.enum(['true', 'false']).optional(),
    search: z.string().max(100).optional(),
    sortBy: z.enum(['name', 'eventType', 'severity', 'enabled', 'createdAt', 'updatedAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});