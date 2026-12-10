import { settingsService, aiService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const getSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.getPublic(req.user.role === 'admin');
  res.json({ success: true, data });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.update(req.params.section, req.body, req.userId, req);
  res.json({ success: true, data });
});

export const testAiConnection = asyncHandler(async (req, res) => {
  const data = await aiService.testConnection();
  res.json({ success: true, data });
});
