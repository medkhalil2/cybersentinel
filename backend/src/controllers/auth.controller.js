import { authService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;
  const result = await authService.login(email, password, rememberMe, req, res);
  
  res.json({
    success: true,
    data: result,
  });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.userId, res, req);
  
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.userId);
  
  res.json({
    success: true,
    data: user,
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  const result = await authService.refreshToken(refreshToken, req);
  
  // Set new cookies. The tokens themselves stay out of the response body so
  // they remain inaccessible to client-side JavaScript.
  authService.setAuthCookies(res, result.accessToken, result.refreshToken, {
    sessionMinutes: result.sessionMinutes,
    rememberMe: result.rememberMe,
  });

  res.json({
    success: true,
    message: 'Token refreshed',
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword(req.userId, currentPassword, newPassword);
  
  // Clear cookies to force re-login
  authService.clearAuthCookies(res);
  
  res.json({
    success: true,
    message: 'Password changed successfully. Please log in again.',
  });
});