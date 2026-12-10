import { User } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { escapeRegExp } from '../utils/regex.js';
import { settingsService } from './settings.service.js';

class UserService {
  // Create user (admin only)
  async createUser(data, actorId, req) {
    const existingUser = await User.findOne({ email: data.email });
    if (existingUser) {
      throw new AppError('Email already in use', 409, 'EMAIL_EXISTS');
    }

    await settingsService.assertPasswordPolicy(data.password);

    const user = await User.create({
      ...data,
      passwordHash: await User.hashPassword(data.password),
    });

    await this.logAudit('USER_CREATED', actorId, { createdUserId: user._id, email: user.email }, req);

    return user.toJSON();
  }

  // Get user by ID
  async getUserById(id) {
    const user = await User.findById(id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return user.toJSON();
  }

  // List users with pagination and filters
  async listUsers(filters = {}) {
    const {
      page = 1,
      limit = 20,
      role,
      isActive,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = filters;

    const query = {};

    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive;
    if (search) {
      const pattern = { $regex: escapeRegExp(search), $options: 'i' };
      query.$or = [{ name: pattern }, { email: pattern }];
    }

    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [users, total] = await Promise.all([
      User.find(query)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    return {
      data: users.map((u) => {
        const { passwordHash, refreshToken, ...rest } = u;
        return rest;
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Update user
  async updateUser(id, data, actorId, req) {
    const user = await User.findById(id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    // PATCH /users/:id is admin-only. Keep the platform reachable: an admin
    // cannot deactivate themselves, and the last active admin cannot lose
    // the role or be deactivated.
    if (actorId.toString() === id.toString() && data.isActive === false) {
      throw new AppError('Cannot deactivate your own account', 400, 'SELF_DEACTIVATION');
    }
    const losesAdmin = user.role === 'admin' && user.isActive
      && ((data.role && data.role !== 'admin') || data.isActive === false);
    if (losesAdmin && !(await User.exists({ role: 'admin', isActive: true, _id: { $ne: user._id } }))) {
      throw new AppError('At least one active administrator is required', 400, 'LAST_ADMIN');
    }

    // Check email uniqueness if changing
    if (data.email && data.email !== user.email) {
      const existing = await User.findOne({ email: data.email });
      if (existing) {
        throw new AppError('Email already in use', 409, 'EMAIL_EXISTS');
      }
    }

    Object.assign(user, data);
    if (data.isActive === false) {
      user.refreshToken = null; // end sessions
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }
    await user.save();

    await this.logAudit('USER_UPDATED', actorId, { updatedUserId: user._id, changes: data }, req);

    return user.toJSON();
  }

  // Update user status (activate/deactivate)
  async updateUserStatus(id, isActive, actorId, req) {
    const user = await User.findById(id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    // Prevent self-deactivation
    if (actorId.toString() === id.toString() && !isActive) {
      throw new AppError('Cannot deactivate your own account', 400, 'SELF_DEACTIVATION');
    }

    const wasActive = user.isActive;
    user.isActive = isActive;
    if (!isActive) {
      user.refreshToken = null; // Invalidate sessions
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }
    await user.save();

    await this.logAudit(
      isActive ? 'USER_UPDATED' : 'USER_DEACTIVATED',
      actorId,
      { updatedUserId: user._id, wasActive, isActive },
      req
    );

    return user.toJSON();
  }

  // Delete user (soft delete - deactivate)
  async deleteUser(id, actorId, req) {
    return this.updateUserStatus(id, false, actorId, req);
  }

  // Audit logging helper
  async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'user',
        resourceId: metadata.createdUserId || metadata.updatedUserId,
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const userService = new UserService();