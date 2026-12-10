import { incidentService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const listIncidents = asyncHandler(async (req, res) => {
  const result = await incidentService.listIncidents(req.query);
  
  res.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.params.id);
  
  res.json({
    success: true,
    data: incident,
  });
});

export const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(req.body, req.userId, req);
  
  res.status(201).json({
    success: true,
    data: incident,
  });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(req.params.id, req.body, req.userId, req);
  
  res.json({
    success: true,
    data: incident,
  });
});

export const addIncidentNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addNote(req.params.id, req.body.content, req.userId, req);
  
  res.json({
    success: true,
    data: incident,
  });
});

export const addAlertToIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.addAlert(req.params.id, req.body.alertIds, req.userId, req);
  
  res.json({
    success: true,
    data: incident,
  });
});

export const removeAlertFromIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.removeAlert(req.params.id, req.params.alertId, req.userId, req);
  
  res.json({
    success: true,
    data: incident,
  });
});

export const summarizeIncident = asyncHandler(async (req, res) => {
  const result = await incidentService.generateSummary(req.params.id, req.userId, req);
  
  res.json({
    success: true,
    data: result,
  });
});

export const getIncidentStats = asyncHandler(async (req, res) => {
  const stats = await incidentService.getStats(req.query);
  
  res.json({
    success: true,
    data: stats,
  });
});