import express from 'express';
import { listIncidents, getIncident, createIncident, updateIncident, addIncidentNote, addAlertToIncident, removeAlertFromIncident, summarizeIncident, getIncidentStats } from '../controllers/incident.controller.js';
import { createIncidentSchema, updateIncidentSchema, addIncidentNoteSchema, addAlertToIncidentSchema, removeAlertFromIncidentSchema, getIncidentSchema, listIncidentsSchema, summarizeIncidentSchema } from '../validators/incident.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canViewAll, canManageIncidents } from '../middleware/authorize.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// View incidents (all authenticated users)
router.get('/', canViewAll, validate(listIncidentsSchema), listIncidents);
router.get('/stats', canViewAll, getIncidentStats);
router.get('/:id', canViewAll, validate(getIncidentSchema), getIncident);

// Manage incidents (analyst and admin)
router.post('/', canManageIncidents, validate(createIncidentSchema), createIncident);
router.patch('/:id', canManageIncidents, validate(updateIncidentSchema), updateIncident);
router.post('/:id/notes', canManageIncidents, validate(addIncidentNoteSchema), addIncidentNote);
router.post('/:id/alerts', canManageIncidents, validate(addAlertToIncidentSchema), addAlertToIncident);
router.delete('/:id/alerts/:alertId', canManageIncidents, validate(removeAlertFromIncidentSchema), removeAlertFromIncident);

// AI summary (analyst and admin, with rate limiting)
router.post('/:id/summarize', canManageIncidents, aiRateLimiter, validate(summarizeIncidentSchema), summarizeIncident);

export default router;