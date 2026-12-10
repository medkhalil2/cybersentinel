import express from 'express';
import { getSettings, updateSettings, testAiConnection } from '../controllers/settings.controller.js';
import { updateSettingsSchema } from '../validators/settings.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canManageSettings } from '../middleware/authorize.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

router.use(authenticate);

// Everyone gets the display settings; admins get the full document.
router.get('/', getSettings);

router.post('/ai/test', canManageSettings, aiRateLimiter, testAiConnection);
router.patch('/:section', canManageSettings, validate(updateSettingsSchema), updateSettings);

export default router;
