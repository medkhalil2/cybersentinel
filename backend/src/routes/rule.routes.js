import express from 'express';
import { listRules, getRule, createRule, updateRule, toggleRuleStatus, deleteRule, testRule } from '../controllers/rule.controller.js';
import { createRuleSchema, updateRuleSchema, toggleRuleStatusSchema, getRuleSchema, listRulesSchema, testRuleSchema } from '../validators/rule.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canManageRules, canViewAll } from '../middleware/authorize.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// View rules (all authenticated users)
router.get('/', canViewAll, validate(listRulesSchema), listRules);
router.get('/:id', canViewAll, validate(getRuleSchema), getRule);

// Manage rules (admin and analyst)
router.post('/', canManageRules, validate(createRuleSchema), createRule);
router.patch('/:id', canManageRules, validate(updateRuleSchema), updateRule);
router.patch('/:id/status', canManageRules, validate(toggleRuleStatusSchema), toggleRuleStatus);
router.delete('/:id', canManageRules, validate(getRuleSchema), deleteRule);

// Test rule (admin and analyst)
router.post('/test', canManageRules, validate(testRuleSchema), testRule);

export default router;