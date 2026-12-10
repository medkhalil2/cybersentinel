import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { User } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { settingsService } from './settings.service.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

// Cookies are Secure by default in production. Set COOKIE_SECURE=false only
// for a deployment that is served over plain HTTP (browsers drop Secure
// cookies on non-HTTPS origins other than localhost).
const cookieSecure = env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production';

class AuthService {
  // The database keeps only a hash of the refresh token, so a leaked backup
  // or read-only DB access cannot be replayed as a session.
  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  // `tv` ties a token to User.tokenVersion. Bumping the version (logout,
  // password change, deactivation) invalidates every token issued before it.
  generateAccessToken(user, sessionMinutes = 60) {
    return jwt.sign(
      { userId: user._id, email: user.email, role: user.role, tv: user.tokenVersion ?? 0 },
      env.JWT_SECRET,
      { expiresIn: `${sessionMinutes}m` }
    );
  }

  // jti makes every refresh token unique, even two issued in the same second.
  generateRefreshToken(user, rememberMe = false) {
    return jwt.sign(
      { userId: user._id, type: 'refresh', remember: rememberMe, tv: user.tokenVersion ?? 0 },
      env.JWT_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN, jwtid: crypto.randomUUID() }
    );
  }

  // Set auth cookies. The access cookie lives exactly as long as the access
  // token (the configured session timeout). The refresh cookie is a session
  // cookie unless "remember me" was ticked, in which case it persists 7 days.
  setAuthCookies(res, accessToken, refreshToken, { sessionMinutes = 60, rememberMe = false } = {}) {
    const accessOptions = {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: 'lax',
      maxAge: sessionMinutes * 60 * 1000,
    };

    const refreshOptions = {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: 'lax',
      ...(rememberMe && { maxAge: 7 * 24 * 60 * 60 * 1000 }),
    };

    res.cookie('accessToken', accessToken, accessOptions);
    res.cookie('refreshToken', refreshToken, refreshOptions);
  }

  // Clear auth cookies
  clearAuthCookies(res) {
    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: 'lax',
    });
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: 'lax',
    });
  }

  // Login user
  async login(email, password, rememberMe, req, res) {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      await this.logAudit('USER_LOGIN_FAILED', null, { email, reason: 'user_not_found' }, req);
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      await this.logAudit('USER_LOGIN_FAILED', user._id, { reason: 'account_deactivated' }, req);
      throw new AppError('Account deactivated', 401, 'ACCOUNT_DEACTIVATED');
    }

    const { security } = await settingsService.get();

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.logAudit('USER_LOGIN_FAILED', user._id, { reason: 'account_locked' }, req);
      const minutes = Math.ceil((user.lockedUntil - Date.now()) / 60000);
      throw new AppError(
        `Account temporarily locked after too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        423,
        'ACCOUNT_LOCKED'
      );
    }

    const isValid = await user.verifyPassword(password);
    if (!isValid) {
      // Atomic increment: concurrent guesses cannot slip past the counter.
      const { failedLoginAttempts } = await User.findByIdAndUpdate(
        user._id,
        { $inc: { failedLoginAttempts: 1 } },
        { new: true }
      );
      if (failedLoginAttempts >= security.maxFailedAttempts) {
        await User.findByIdAndUpdate(user._id, {
          failedLoginAttempts: 0,
          lockedUntil: new Date(Date.now() + security.lockoutMinutes * 60000),
        });
      }
      await this.logAudit('USER_LOGIN_FAILED', user._id, { reason: 'invalid_password', failedLoginAttempts }, req);
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    // Update last login and clear lockout state
    user.lastLoginAt = new Date();
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();

    // Generate tokens
    const accessToken = this.generateAccessToken(user, security.sessionTimeoutMinutes);
    const refreshToken = this.generateRefreshToken(user, !!rememberMe);

    // Store only the refresh token hash
    user.refreshToken = this.hashToken(refreshToken);
    await user.save();

    // Set cookies
    this.setAuthCookies(res, accessToken, refreshToken, {
      sessionMinutes: security.sessionTimeoutMinutes,
      rememberMe,
    });

    // Log successful login
    await this.logAudit('USER_LOGIN', user._id, { email }, req);

    // Tokens are returned only via httpOnly cookies set above. Echoing them
    // in the response body would expose them to JavaScript and defeat that.
    return {
      user: user.toJSON(),
    };
  }

  // Logout user
  async logout(userId, res, req) {
    await User.findByIdAndUpdate(userId, { refreshToken: null, $inc: { tokenVersion: 1 } });
    this.clearAuthCookies(res);
    await this.logAudit('USER_LOGOUT', userId, {}, req);
  }

  // Refresh access token
  async refreshToken(refreshToken, req) {
    if (!refreshToken) {
      throw new AppError('Refresh token required', 401, 'REFRESH_TOKEN_REQUIRED');
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, env.JWT_SECRET);
    } catch {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (decoded.type !== 'refresh') {
      throw new AppError('Invalid token type', 401, 'INVALID_TOKEN_TYPE');
    }

    const user = await User.findById(decoded.userId).select('+refreshToken');
    if (!user || !user.isActive) {
      throw new AppError('User not found or deactivated', 401, 'USER_NOT_FOUND');
    }

    if (user.refreshToken !== this.hashToken(refreshToken) || (decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    const { security } = await settingsService.get();
    const rememberMe = !!decoded.remember;
    const newAccessToken = this.generateAccessToken(user, security.sessionTimeoutMinutes);
    const newRefreshToken = this.generateRefreshToken(user, rememberMe);

    user.refreshToken = this.hashToken(newRefreshToken);
    await user.save();

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      sessionMinutes: security.sessionTimeoutMinutes,
      rememberMe,
    };
  }

  // Get current user
  async getCurrentUser(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return user.toJSON();
  }

  // Change password
  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const isValid = await user.verifyPassword(currentPassword);
    if (!isValid) {
      throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
    }

    await settingsService.assertPasswordPolicy(newPassword);
    user.passwordHash = await User.hashPassword(newPassword);
    user.refreshToken = null;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1; // Invalidate all sessions, including live access tokens
    await user.save();

    return { success: true };
  }

  // Audit logging helper
  async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'user',
        resourceId: actorId,
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const authService = new AuthService();