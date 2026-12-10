import { z } from 'zod';

const days = z.coerce.number().int().min(30).max(3650);

const sections = {
  general: z.object({
    platformName: z.string().trim().min(1).max(60),
    timezone: z.string().trim().min(1).max(64),
    dateFormat: z.enum(['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY']),
  }),
  security: z.object({
    sessionTimeoutMinutes: z.coerce.number().int().min(15).max(1440),
    maxFailedAttempts: z.coerce.number().int().min(3).max(20),
    lockoutMinutes: z.coerce.number().int().min(5).max(1440),
    passwordMinLength: z.coerce.number().int().min(8).max(64),
  }),
  retention: z.object({
    eventsDays: days,
    alertsDays: days,
    incidentsDays: days,
    auditLogsDays: days,
    importsDays: days,
  }),
  ai: z.object({
    enabled: z.boolean(),
    apiUrl: z.union([z.literal(''), z.string().url().max(500)]),
    model: z.string().trim().max(100),
    apiKey: z.string().max(500),
    clearApiKey: z.boolean(),
  }),
};

export const updateSettingsSchema = z
  .object({
    params: z.object({ section: z.enum(['general', 'security', 'retention', 'ai']) }),
    query: z.any(),
    body: z.any(),
  })
  .transform((req, ctx) => {
    const parsed = sections[req.params.section].partial().strict().safeParse(req.body);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: ['body', ...issue.path] }));
      return z.NEVER;
    }
    return { ...req, body: parsed.data };
  });
