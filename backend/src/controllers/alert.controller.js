import { alertService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const listAlerts = asyncHandler(async (req, res) => {
  const result = await alertService.listAlerts(req.query);
  
  res.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

export const getAlert = asyncHandler(async (req, res) => {
  const alert = await alertService.getAlertById(req.params.id);
  
  res.json({
    success: true,
    data: alert,
  });
});

export const updateAlert = asyncHandler(async (req, res) => {
  const alert = await alertService.updateAlert(req.params.id, req.body, req.userId, req);
  
  res.json({
    success: true,
    data: alert,
  });
});

export const addAlertNote = asyncHandler(async (req, res) => {
  const alert = await alertService.addNote(req.params.id, req.body.content, req.userId, req);
  
  res.json({
    success: true,
    data: alert,
  });
});

export const explainAlert = asyncHandler(async (req, res) => {
  const result = await alertService.generateExplanation(req.params.id, req.userId, req);
  
  res.json({
    success: true,
    data: result,
  });
});

export const createIncidentFromAlert = asyncHandler(async (req, res) => {
  const incident = await alertService.createIncident(req.params.id, req.body, req.userId, req);
  
  res.status(201).json({
    success: true,
    data: incident,
  });
});

export const getAlertStats = asyncHandler(async (req, res) => {
  const stats = await alertService.getStats(req.query);
  
  res.json({
    success: true,
    data: stats,
  });
});