import { describe, it, expect, vi } from 'vitest';
import {
  authorize,
  canManageUsers,
  canManageRules,
  canImportLogs,
  canViewAll,
} from '../middleware/authorize.js';

// Runs a middleware against a fake request for the given role and reports
// whether next() was called (allowed) and what status was sent if not.
function run(middleware, role) {
  const req = role ? { user: { role, _id: 'u1' } } : {};
  let status = null;
  const res = {
    status: (code) => {
      status = code;
      return { json: vi.fn() };
    },
  };
  const next = vi.fn();
  middleware(req, res, next);
  return { allowed: next.mock.calls.length === 1, status };
}

describe('authorize', () => {
  it('requires authentication', () => {
    expect(run(canViewAll, null)).toEqual({ allowed: false, status: 401 });
  });

  // Regression: authorize() took Math.max of the allowed roles, so listing
  // several roles demanded the *highest* one and every endpoint effectively
  // became admin-only. The bar must be the lowest listed role.
  describe('allows every role the caller lists', () => {
    it.each(['admin', 'analyst', 'viewer'])('canViewAll admits %s', (role) => {
      expect(run(canViewAll, role).allowed).toBe(true);
    });

    it.each(['admin', 'analyst'])('canImportLogs admits %s', (role) => {
      expect(run(canImportLogs, role).allowed).toBe(true);
    });

    it.each(['admin', 'analyst'])('canManageRules admits %s', (role) => {
      expect(run(canManageRules, role).allowed).toBe(true);
    });
  });

  describe('still rejects roles below the bar', () => {
    it('canImportLogs rejects viewer', () => {
      expect(run(canImportLogs, 'viewer')).toEqual({ allowed: false, status: 403 });
    });

    it('canManageUsers rejects analyst and viewer', () => {
      expect(run(canManageUsers, 'analyst')).toEqual({ allowed: false, status: 403 });
      expect(run(canManageUsers, 'viewer')).toEqual({ allowed: false, status: 403 });
    });

    it('rejects an unknown role', () => {
      expect(run(canViewAll, 'nonsense')).toEqual({ allowed: false, status: 403 });
    });

    it('honours an explicit single-role requirement', () => {
      expect(run(authorize('admin'), 'analyst')).toEqual({ allowed: false, status: 403 });
      expect(run(authorize('admin'), 'admin').allowed).toBe(true);
    });
  });
});
