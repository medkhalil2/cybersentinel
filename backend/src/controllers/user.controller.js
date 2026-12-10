import { userService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.userId, req);
  
  res.status(201).json({
    success: true,
    data: user,
  });
});

export const getUser = asyncHandler(async (req, res) => {
  // Non-admins may only read their own record; otherwise any authenticated
  // user could enumerate every account by id.
  if (req.user.role !== 'admin' && req.params.id !== req.userId.toString()) {
    return res.status(403).json({
      success: false,
      error: 'Insufficient permissions',
      code: 'FORBIDDEN',
    });
  }

  const user = await userService.getUserById(req.params.id);

  res.json({
    success: true,
    data: user,
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  
  res.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.userId, req);
  
  res.json({
    success: true,
    data: user,
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus(req.params.id, req.body.isActive, req.userId, req);
  
  res.json({
    success: true,
    data: user,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  await userService.deleteUser(req.params.id, req.userId, req);
  
  res.json({
    success: true,
    message: 'User deactivated successfully',
  });
});