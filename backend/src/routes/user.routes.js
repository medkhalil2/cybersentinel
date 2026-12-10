import express from 'express';
import { createUser, getUser, listUsers, updateUser, updateUserStatus, deleteUser } from '../controllers/user.controller.js';
import { createUserSchema, updateUserSchema, updateUserStatusSchema, getUserSchema, listUsersSchema } from '../validators/user.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { canManageUsers } from '../middleware/authorize.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Admin-only routes
router.post('/', canManageUsers, validate(createUserSchema), createUser);
router.get('/', canManageUsers, validate(listUsersSchema), listUsers);
router.get('/:id', validate(getUserSchema), getUser);
router.patch('/:id', canManageUsers, validate(updateUserSchema), updateUser);
router.patch('/:id/status', canManageUsers, validate(updateUserStatusSchema), updateUserStatus);
router.delete('/:id', canManageUsers, validate(getUserSchema), deleteUser);

export default router;