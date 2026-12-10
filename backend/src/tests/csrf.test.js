import { describe, it, expect, vi } from 'vitest';
import { csrfProtection } from '../middleware/csrf.js';

const run = (method, headers = {}) => {
  const req = {
    method,
    headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    get(name) {
      return this.headers[name.toLowerCase()];
    },
  };
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  csrfProtection(req, res, next);
  return { res, next };
};

describe('csrfProtection', () => {
  it('rejects a cookie-authenticated POST without the CSRF header', () => {
    const { res, next } = run('POST');
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0].code).toBe('CSRF_REJECTED');
  });

  it.each(['PATCH', 'DELETE', 'PUT'])('rejects %s without the CSRF header', (method) => {
    expect(run(method).next).not.toHaveBeenCalled();
  });

  it('accepts unsafe methods that carry the header', () => {
    expect(run('POST', { 'X-Requested-With': 'XMLHttpRequest' }).next).toHaveBeenCalled();
  });

  it('does not require the header on reads', () => {
    expect(run('GET').next).toHaveBeenCalled();
  });

  it('skips Bearer-token clients, which carry no ambient credentials', () => {
    expect(run('POST', { Authorization: 'Bearer abc' }).next).toHaveBeenCalled();
  });
});
