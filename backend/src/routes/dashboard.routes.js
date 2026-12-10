import express from 'express';
import { getDashboardSummary, getDashboardTrends, getReportSummary, getReportHtml, getAuditLogs } from '../controllers/dashboard.controller.js';
import { dashboardSummarySchema, dashboardTrendsSchema, reportSummarySchema, auditLogsSchema } from '../validators/dashboard.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canViewAll, canViewAuditLogs } from '../middleware/authorize.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Dashboard (all authenticated users)
router.get('/summary', canViewAll, validate(dashboardSummarySchema), getDashboardSummary);
router.get('/trends', canViewAll, validate(dashboardTrendsSchema), getDashboardTrends);

// Reports (all authenticated users)
router.get('/reports/summary', canViewAll, validate(reportSummarySchema), getReportSummary);
router.get('/reports/html', canViewAll, validate(reportSummarySchema), getReportHtml);

// Audit logs (admin only)
router.get('/audit-logs', canViewAuditLogs, validate(auditLogsSchema), getAuditLogs);

export default router;