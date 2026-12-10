import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { authService } from '../services/auth.service.js';
import { User } from '../models/index.js';

describe('AuthService', () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  describe('generateAccessToken', () => {
    it('should generate a valid JWT access token', () => {
      const user = { _id: 'user123', email: 'test@example.com', role: 'analyst' };
      const token = authService.generateAccessToken(user);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should include user info in token payload', () => {
      const user = { _id: 'user123', email: 'test@example.com', role: 'analyst' };
      const token = authService.generateAccessToken(user);
      
      // Decode payload (second part of JWT)
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      expect(payload.userId).toBe('user123');
      expect(payload.email).toBe('test@example.com');
      expect(payload.role).toBe('analyst');
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a valid JWT refresh token', () => {
      const user = { _id: 'user123', email: 'test@example.com', role: 'analyst' };
      const token = authService.generateRefreshToken(user);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should include type: refresh in payload', () => {
      const user = { _id: 'user123', email: 'test@example.com', role: 'analyst' };
      const token = authService.generateRefreshToken(user);
      
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      expect(payload.type).toBe('refresh');
    });
  });

  describe('hashPassword', () => {
    it('should hash password using Argon2', async () => {
      const password = 'TestPass123!';
      const hash = await User.hashPassword(password);
      
      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50); // Argon2 hashes are long
    });

    it('should produce different hashes for same password', async () => {
      const password = 'TestPass123!';
      const hash1 = await User.hashPassword(password);
      const hash2 = await User.hashPassword(password);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should verify correct password using instance method', async () => {
      const password = 'TestPass123!';
      const hash = await User.hashPassword(password);
      const user = new User({ passwordHash: hash });
      const isValid = await user.verifyPassword(password);
      
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password using instance method', async () => {
      const password = 'TestPass123!';
      const wrongPassword = 'WrongPass123!';
      const hash = await User.hashPassword(password);
      const user = new User({ passwordHash: hash });
      const isValid = await user.verifyPassword(wrongPassword);
      
      expect(isValid).toBe(false);
    });
  });

  describe('login', () => {
    it('should login successfully with correct credentials', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst'
      });

      const mockReq = { ip: '127.0.0.1', headers: { 'user-agent': 'test' } };
      const mockRes = {
        cookie: vi.fn()
      };

      const result = await authService.login('test@example.com', password, false, mockReq, mockRes);
      
      expect(result).toBeDefined();
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('test@example.com');
      // Tokens must be delivered only as httpOnly cookies, never in the body.
      expect(result.accessToken).toBeUndefined();
      expect(result.refreshToken).toBeUndefined();
      expect(mockRes.cookie).toHaveBeenCalledWith('accessToken', expect.any(String), expect.objectContaining({ httpOnly: true }));
      expect(mockRes.cookie).toHaveBeenCalledWith('refreshToken', expect.any(String), expect.objectContaining({ httpOnly: true }));
    });

    it('should fail with incorrect password', async () => {
      const password = 'TestPass123!';
      await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst'
      });

      const mockReq = { ip: '127.0.0.1' };
      const mockRes = { cookie: vi.fn() };

      await expect(authService.login('test@example.com', 'WrongPass123!', false, mockReq, mockRes))
        .rejects.toThrow('Invalid credentials');
    });

    it('should fail for non-existent user', async () => {
      const mockReq = { ip: '127.0.0.1' };
      const mockRes = { cookie: vi.fn() };

      await expect(authService.login('nonexistent@example.com', 'password', false, mockReq, mockRes))
        .rejects.toThrow('Invalid credentials');
    });

    it('should fail for inactive user', async () => {
      const password = 'TestPass123!';
      await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst',
        isActive: false
      });

      const mockReq = { ip: '127.0.0.1' };
      const mockRes = { cookie: vi.fn() };

      await expect(authService.login('test@example.com', password, false, mockReq, mockRes))
        .rejects.toThrow('Account deactivated');
    });

    it('should keep the login for 7 days only when rememberMe is ticked', async () => {
      const password = 'TestPass123!';
      await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst'
      });

      const mockReq = { ip: '127.0.0.1' };
      const refreshMaxAge = async (rememberMe) => {
        const mockRes = { cookie: vi.fn() };
        await authService.login('test@example.com', password, rememberMe, mockReq, mockRes);
        return mockRes.cookie.mock.calls.find(call => call[0] === 'refreshToken')[2].maxAge;
      };

      expect(await refreshMaxAge(true)).toBe(7 * 24 * 60 * 60 * 1000);
      expect(await refreshMaxAge(false)).toBeUndefined();
    });
  });

  describe('logout', () => {
    it('should clear refresh token from user', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst',
        refreshToken: 'some-refresh-token'
      });

      const mockRes = { clearCookie: vi.fn() };
      const mockReq = { ip: '127.0.0.1' };

      await authService.logout(user._id, mockRes, mockReq);
      
      const updatedUser = await User.findById(user._id).select('+refreshToken');
      expect(updatedUser.refreshToken).toBeNull(); // set to null by findByIdAndUpdate
      expect(mockRes.clearCookie).toHaveBeenCalled();
    });
  });

  describe('refreshToken', () => {
    it('should issue new tokens with valid refresh token', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst'
      });

      // Generate a valid refresh token using the service
      const refreshToken = authService.generateRefreshToken(user);
      user.refreshToken = authService.hashToken(refreshToken);
      await user.save();

      const mockReq = { ip: '127.0.0.1' };
      const result = await authService.refreshToken(refreshToken, mockReq);
      
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.accessToken).not.toBe(result.refreshToken);
    });

    it('should fail with invalid refresh token', async () => {
      const mockReq = { ip: '127.0.0.1' };
      
      await expect(authService.refreshToken('invalid-token', mockReq))
        .rejects.toThrow('Invalid refresh token');
    });

    it('should fail when token type is not refresh', async () => {
      // Create an access token (not refresh)
      const accessToken = authService.generateAccessToken({ _id: 'user1', email: 'test@test.com', role: 'analyst' });
      
      const mockReq = { ip: '127.0.0.1' };
      
      await expect(authService.refreshToken(accessToken, mockReq))
        .rejects.toThrow('Invalid token type');
    });

    it('should fail when user not found', async () => {
      // Create a valid refresh token for non-existent user
      const refreshToken = authService.generateRefreshToken({ _id: '507f1f77bcf86cd799439011', email: 'test@test.com', role: 'analyst' });
      
      const mockReq = { ip: '127.0.0.1' };
      
      await expect(authService.refreshToken(refreshToken, mockReq))
        .rejects.toThrow('User not found or deactivated');
    });

    it('should fail when refresh token does not match user', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst',
        refreshToken: 'stored-refresh-token'
      });

      // Use a different refresh token
      const differentToken = authService.generateRefreshToken(user);
      
      const mockReq = { ip: '127.0.0.1' };
      
      await expect(authService.refreshToken(differentToken, mockReq))
        .rejects.toThrow('Invalid refresh token');
    });
  });

  describe('getCurrentUser', () => {
    it('should return user without password and refresh token', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst',
        refreshToken: 'some-token'
      });

      const result = await authService.getCurrentUser(user._id);
      
      expect(result).toBeDefined();
      expect(result._id.toString()).toBe(user._id.toString());
      expect(result.email).toBe('test@example.com');
      expect(result.passwordHash).toBeUndefined();
      expect(result.refreshToken).toBeUndefined();
    });

    it('should throw error for non-existent user', async () => {
      await expect(authService.getCurrentUser('507f1f77bcf86cd799439011'))
        .rejects.toThrow('User not found');
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      const oldPassword = 'OldPass123!';
      const newPassword = 'NewPassword123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(oldPassword),
        role: 'analyst'
      });

      await authService.changePassword(user._id, oldPassword, newPassword);
      
      // Verify new password works
      const updatedUser = await User.findById(user._id).select('+passwordHash');
      const isValid = await updatedUser.verifyPassword(newPassword);
      expect(isValid).toBe(true);
    });

    it('should fail with incorrect current password', async () => {
      const password = 'TestPass123!';
      const user = await User.create({
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: await User.hashPassword(password),
        role: 'analyst'
      });

      await expect(authService.changePassword(user._id, 'WrongPass123!', 'NewPassword123!'))
        .rejects.toThrow('Current password is incorrect');
    });

    it('should fail for non-existent user', async () => {
      await expect(authService.changePassword('507f1f77bcf86cd799439011', 'old', 'new'))
        .rejects.toThrow('User not found');
    });
  });

  describe('setAuthCookies', () => {
    it('should set access and refresh token cookies', () => {
      const mockRes = { cookie: vi.fn() };
      
      authService.setAuthCookies(mockRes, 'access-token', 'refresh-token');
      
      expect(mockRes.cookie).toHaveBeenCalledTimes(2);
      const calls = mockRes.cookie.mock.calls;
      expect(calls[0][0]).toBe('accessToken');
      expect(calls[0][1]).toBe('access-token');
      expect(calls[1][0]).toBe('refreshToken');
      expect(calls[1][1]).toBe('refresh-token');
    });

    it('persists the refresh cookie for 7 days only when rememberMe is set', () => {
      const remembered = { cookie: vi.fn() };
      authService.setAuthCookies(remembered, 'access-token', 'refresh-token', { sessionMinutes: 30, rememberMe: true });
      const rememberedCalls = remembered.cookie.mock.calls;
      expect(rememberedCalls.find(c => c[0] === 'accessToken')[2].maxAge).toBe(30 * 60 * 1000);
      expect(rememberedCalls.find(c => c[0] === 'refreshToken')[2].maxAge).toBe(7 * 24 * 60 * 60 * 1000);

      const session = { cookie: vi.fn() };
      authService.setAuthCookies(session, 'access-token', 'refresh-token', { sessionMinutes: 30 });
      expect(session.cookie.mock.calls.find(c => c[0] === 'refreshToken')[2].maxAge).toBeUndefined();
    });
  });

  describe('clearAuthCookies', () => {
    it('should clear both cookies', () => {
      const mockRes = { clearCookie: vi.fn() };
      
      authService.clearAuthCookies(mockRes);
      
      expect(mockRes.clearCookie).toHaveBeenCalledTimes(2);
      expect(mockRes.clearCookie).toHaveBeenCalledWith('accessToken', expect.any(Object));
      expect(mockRes.clearCookie).toHaveBeenCalledWith('refreshToken', expect.any(Object));
    });
  });

  describe('login lockout', () => {
    const req = { ip: '127.0.0.1', get: () => 'vitest' };
    const makeRes = () => ({ cookie: vi.fn() });

    const createUser = async () =>
      User.create({
        name: 'Lock Test',
        email: 'lock@example.com',
        passwordHash: await User.hashPassword('CorrectHorse123!'),
        role: 'analyst',
      });

    it('locks the account after the configured number of failures, even for the right password', async () => {
      await createUser();
      for (let i = 0; i < 5; i++) {
        await expect(authService.login('lock@example.com', 'wrong-password', false, req, makeRes()))
          .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      }

      await expect(authService.login('lock@example.com', 'CorrectHorse123!', false, req, makeRes()))
        .rejects.toMatchObject({ code: 'ACCOUNT_LOCKED', statusCode: 423 });
    });

    it('resets the failure counter after a successful login', async () => {
      await createUser();
      for (let i = 0; i < 4; i++) {
        await expect(authService.login('lock@example.com', 'wrong-password', false, req, makeRes()))
          .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      }
      await authService.login('lock@example.com', 'CorrectHorse123!', false, req, makeRes());

      // Four more failures would exceed the limit if the counter had not reset.
      for (let i = 0; i < 4; i++) {
        await expect(authService.login('lock@example.com', 'wrong-password', false, req, makeRes()))
          .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      }
    });

    it('lets the user in again once the lock has expired', async () => {
      const user = await createUser();
      await User.findByIdAndUpdate(user._id, { lockedUntil: new Date(Date.now() - 1000) });

      const result = await authService.login('lock@example.com', 'CorrectHorse123!', false, req, makeRes());
      expect(result.user.email).toBe('lock@example.com');
    });
  });

  describe('password policy', () => {
    it('rejects a new password shorter than the configured minimum', async () => {
      const user = await User.create({
        name: 'Policy Test',
        email: 'policy@example.com',
        passwordHash: await User.hashPassword('OldPassword123!'),
        role: 'analyst',
      });

      await expect(authService.changePassword(user._id, 'OldPassword123!', 'Short1!'))
        .rejects.toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
    });
  });
});