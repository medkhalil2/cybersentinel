import express from 'express';
import { createImport, listImports, getImport, listEvents, getEvent, getEventStats, getEventFacets, uploadMiddleware } from '../controllers/event.controller.js';
import { createImportSchema, getImportSchema, listImportsSchema } from '../validators/import.js';
import { listEventsSchema, getEventSchema, eventStatsSchema } from '../validators/event.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canImportLogs, canViewAll } from '../middleware/authorize.js';
import { uploadRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Event routes (all authenticated users).
// These must be registered before '/:id', otherwise '/:id' swallows
// '/events' and the request fails ObjectId validation instead.
router.get('/events/stats', canViewAll, validate(eventStatsSchema), getEventStats);
router.get('/events/facets', canViewAll, getEventFacets);
router.get('/events/:id', canViewAll, validate(getEventSchema), getEvent);
router.get('/events', canViewAll, validate(listEventsSchema), listEvents);

// Import routes (analyst and admin)
router.post('/', canImportLogs, uploadRateLimiter, uploadMiddleware, validate(createImportSchema), createImport);
router.get('/', canImportLogs, validate(listImportsSchema), listImports);
router.get('/:id', canImportLogs, validate(getImportSchema), getImport);

export default router;