import { reportService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await reportService.getDashboardSummary(req.query);
  
  res.json({
    success: true,
    data: summary,
  });
});

export const getDashboardTrends = asyncHandler(async (req, res) => {
  const trends = await reportService.getTrends(req.query);
  
  res.json({
    success: true,
    data: trends,
  });
});

export const getReportSummary = asyncHandler(async (req, res) => {
  const report = await reportService.generateReport(req.query);
  
  res.json({
    success: true,
    data: report,
  });
});

export const getReportHtml = asyncHandler(async (req, res) => {
  const reportData = await reportService.generateReport(req.query);
  const html = reportService.generateHtmlReport(reportData);
  
  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 50,
    actorId,
    action,
    resourceType,
    startDate,
    endDate,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const query = {};
  if (actorId) query.actorId = actorId;
  if (action) query.action = action;
  if (resourceType) query.resourceType = resourceType;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const { AuditLog } = await import('../models/index.js');
  
  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .populate('actorId', 'name email')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});