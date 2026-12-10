import express from 'express';
import { listAlerts, getAlert, updateAlert, addAlertNote, explainAlert, createIncidentFromAlert, getAlertStats } from '../controllers/alert.controller.js';
import { updateAlertSchema, addAlertNoteSchema, getAlertSchema, listAlertsSchema, explainAlertSchema, createIncidentFromAlertSchema } from '../validators/alert.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canViewAll, canUpdateAlerts } from '../middleware/authorize.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// View alerts (all authenticated users)
router.get('/', canViewAll, validate(listAlertsSchema), listAlerts);
router.get('/stats', canViewAll, getAlertStats);
router.get('/:id', canViewAll, validate(getAlertSchema), getAlert);

// Update alerts (analyst and admin)
router.patch('/:id', canUpdateAlerts, validate(updateAlertSchema), updateAlert);
router.post('/:id/notes', canUpdateAlerts, validate(addAlertNoteSchema), addAlertNote);

// AI explanation (analyst and admin, with rate limiting)
router.post('/:id/explain', canUpdateAlerts, aiRateLimiter, validate(explainAlertSchema), explainAlert);

// Create incident from alert (analyst and admin)
router.post('/:id/create-incident', canUpdateAlerts, validate(createIncidentFromAlertSchema), createIncidentFromAlert);

export default router;