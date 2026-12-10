import { describe, it, expect, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/environment.js';
import { sanitizeInput } from '../middleware/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { escapeRegExp } from '../utils/regex.js';
import { DetectionRule, Event, User } from '../models/index.js';
import { updateRule } from '../controllers/rule.controller.js';
import { ingestionService } from '../services/ingestion.service.js';
import { normalizationService } from '../services/normalization.service.js';
import { userService } from '../services/user.service.js';
import { incidentService } from '../services/incident.service.js';
import { Alert } from '../models/index.js';
import { detectionService } from '../services/detection.service.js';
import { authService } from '../services/auth.service.js';

const mockRes = () => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  return res;
};
const mockReq = { ip: '127.0.0.1', get: () => 'vitest' };

describe('sanitizeInput', () => {
  it('drops operator keys at any depth', () => {
    const req = { body: { email: { $ne: null }, nested: [{ ok: 1, $where: 'x' }] }, query: { a: { $gt: '' } } };
    sanitizeInput(req, {}, () => {});
    expect(req.body).toEqual({ email: {}, nested: [{ ok: 1 }] });
    expect(req.query).toEqual({ a: {} });
  });

  it('leaves string values alone, e.g. a password starting with "$"', () => {
    const req = { body: { password: '$ecret.value-123', note: '.hidden' }, query: {} };
    sanitizeInput(req, {}, () => {});
    expect(req.body).toEqual({ password: '$ecret.value-123', note: '.hidden' });
  });
});

describe('escapeRegExp', () => {
  it('turns regex metacharacters into literals', () => {
    const pattern = escapeRegExp('a(b.c)*');
    expect(() => new RegExp(pattern)).not.toThrow();
    expect(new RegExp(pattern).test('a(b.c)*')).toBe(true);
    expect(new RegExp(pattern).test('a(bxc)*')).toBe(false);
  });
});

describe('authenticate', () => {
  it('rejects a refresh token presented as an access token', async () => {
    const user = await User.create({
      name: 'Test User',
      email: 'refresh-as-access@test.com',
      passwordHash: 'x',
      role: 'admin',
    });
    const token = jwt.sign({ userId: user._id, type: 'refresh' }, env.JWT_SECRET, { expiresIn: '1h' });
    const res = mockRes();
    const next = vi.fn();

    await authenticate({ cookies: { accessToken: token }, headers: {} }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe('updateRule', () => {
  it('edits a rule and bumps its version', async () => {
    const rule = await DetectionRule.create({
      name: 'Some rule',
      description: 'A description that is long enough',
      eventType: 'authentication_failure',
      conditions: { threshold: 5 },
      severity: 'low',
    });
    const res = mockRes();
    const done = new Promise((resolve) => { res.json.mockImplementation(resolve); });
    const next = vi.fn();

    updateRule({ params: { id: rule._id.toString() }, body: { severity: 'high' } }, res, next);
    await Promise.race([done, new Promise((r) => setTimeout(r, 2000))]);

    expect(next).not.toHaveBeenCalled();
    const stored = await DetectionRule.findById(rule._id);
    expect(stored.severity).toBe('high');
    expect(stored.version).toBe(2);
  });
});

describe('normalizationService.parseTimestamp', () => {
  it('reads epoch seconds and milliseconds, as numbers or CSV text', () => {
    const iso = '2026-01-15T10:00:00.000Z';
    const ms = Date.parse(iso);
    expect(normalizationService.parseTimestamp(ms).toISOString()).toBe(iso);
    expect(normalizationService.parseTimestamp(ms / 1000).toISOString()).toBe(iso);
    expect(normalizationService.parseTimestamp(String(ms / 1000)).toISOString()).toBe(iso);
    expect(normalizationService.parseTimestamp(iso).toISOString()).toBe(iso);
  });

  it('keeps unparseable values invalid so the row is rejected', () => {
    expect(Number.isNaN(normalizationService.parseTimestamp('not a date').getTime())).toBe(true);
  });
});

describe('normalizationService.saveEvents', () => {
  it('saves valid events and reports the ones the schema rejects', async () => {
    const good = { timestamp: new Date(), source: 's', eventType: 'e', message: 'ok', rawEvent: {} };
    const bad = { ...good, message: 'x'.repeat(3000), rawEvent: { row: 'bad' } };

    const result = await normalizationService.saveEvents([good, bad, good], new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), mockReq);

    expect(result.saved).toBe(2);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rawData).toEqual({ row: 'bad' });
    expect(await Event.countDocuments()).toBe(2);
  });
});

describe('ingestionService.processFile', () => {
  const upload = (name, text) => ({
    originalname: name,
    mimetype: 'application/octet-stream',
    size: text.length,
    buffer: Buffer.from(text, 'utf-8'),
  });

  it('parses a CSV saved with a UTF-8 BOM (Excel) without corrupting the first column', async () => {
    const file = upload('events.csv', '\uFEFFtimestamp,message\r\n2026-01-15T10:00:00Z,hello\r\n');
    const record = await ingestionService.createImportRecord(file, new mongoose.Types.ObjectId());

    const { records } = await ingestionService.processFile(file, record, record.uploadedBy, mockReq);

    expect(records).toEqual([{ timestamp: '2026-01-15T10:00:00Z', message: 'hello' }]);
  });

  it('parses a JSON array saved with a BOM and an upper-case extension', async () => {
    const file = upload('EVENTS.JSON', '\uFEFF[{"timestamp":"2026-01-15T10:00:00Z","message":"hi"}]');
    const record = await ingestionService.createImportRecord(file, new mongoose.Types.ObjectId());

    const { records, parseErrors } = await ingestionService.processFile(file, record, record.uploadedBy, mockReq);

    expect(parseErrors).toHaveLength(0);
    expect(records).toHaveLength(1);
  });

  it('caps stored import errors so a bad file cannot exceed the document limit', async () => {
    const file = upload('events.csv', 'a\n1\n');
    const record = await ingestionService.createImportRecord(file, new mongoose.Types.ObjectId());
    const errors = Array.from({ length: 500 }, (_, i) => ({ line: i + 1, message: 'bad' }));

    await ingestionService.completeImport(record, 0, 500, 0, errors, mockReq);

    expect(record.errors).toHaveLength(100);
    expect(record.rejectedRecords).toBe(500);
  });
});

describe('userService.updateUser', () => {
  const makeUser = (email, role = 'admin', isActive = true) =>
    User.create({ name: 'Test User', email, passwordHash: 'x', role, isActive });

  it('refuses to demote or deactivate the last active admin', async () => {
    const admin = await makeUser('only-admin@test.com');
    const other = await makeUser('analyst@test.com', 'analyst');

    await expect(userService.updateUser(admin._id, { role: 'viewer' }, other._id, mockReq))
      .rejects.toMatchObject({ code: 'LAST_ADMIN' });
    await expect(userService.updateUser(admin._id, { isActive: false }, other._id, mockReq))
      .rejects.toMatchObject({ code: 'LAST_ADMIN' });
  });

  it('refuses self-deactivation through the generic update', async () => {
    const admin = await makeUser('admin-a@test.com');
    await makeUser('admin-b@test.com');

    await expect(userService.updateUser(admin._id, { isActive: false }, admin._id, mockReq))
      .rejects.toMatchObject({ code: 'SELF_DEACTIVATION' });
  });

  it('allows demoting an admin while another active admin remains', async () => {
    const a = await makeUser('admin-c@test.com');
    const b = await makeUser('admin-d@test.com');

    const updated = await userService.updateUser(a._id, { role: 'analyst' }, b._id, mockReq);

    expect(updated.role).toBe('analyst');
  });

  it('treats search text literally instead of as a regex', async () => {
    await makeUser('plain@test.com');

    const result = await userService.listUsers({ search: '(' });

    expect(result.data).toHaveLength(0);
  });
});

describe('incidentService.addAlert', () => {
  it('accepts the same alert id twice in one request', async () => {
    const alert = await Alert.create({
      title: 'Alert',
      description: 'desc',
      severity: 'low',
      status: 'new',
      ruleId: new mongoose.Types.ObjectId(),
      eventIds: [],
      firstSeen: new Date(),
      lastSeen: new Date(),
    });
    const owner = new mongoose.Types.ObjectId();
    const incident = await incidentService.createIncident(
      { title: 'Incident title', description: 'An incident description', severity: 'low', status: 'new' },
      owner,
      mockReq
    );
    const id = alert._id.toString();

    const result = await incidentService.addAlert(incident._id, [id, id], owner, mockReq);

    expect(result.alertIds).toHaveLength(1);
  });
});

describe('duplicate detection', () => {
  const raw = (message) => ({ timestamp: '2026-01-15T10:00:00Z', user: 'alice', event_type: 'failed_login', ip: '10.0.0.1', message });
  const run = async (records) => {
    await Event.init(); // unique index must exist before inserting
    const { events } = normalizationService.normalizeEvents(records, 'csv', null);
    return normalizationService.saveEvents(events, new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), mockReq);
  };

  it('skips events that were already imported and reports them as duplicates', async () => {
    const first = await run([raw('one'), raw('two')]);
    expect(first).toMatchObject({ saved: 2, duplicates: 0 });

    const again = await run([raw('one'), raw('two'), raw('three')]);
    expect(again).toMatchObject({ saved: 1, duplicates: 2 });
    expect(await Event.countDocuments()).toBe(3);
  });

  it('skips a repeated row inside one file and still reports schema-invalid rows', async () => {
    const result = await run([raw('a'), raw('a'), raw('b'), raw('x'.repeat(3000))]);

    expect(result).toMatchObject({ saved: 2, duplicates: 1 });
    expect(result.errors).toHaveLength(1);
  });

  it('treats events that differ in any identifying field as distinct', async () => {
    const other = { ...raw('same'), user: 'bob' };
    const result = await run([raw('same'), other]);

    expect(result.saved).toBe(2);
  });
});

describe('detection by detector id', () => {
  const base = Date.parse('2026-01-15T10:00:00.000Z');
  const failures = Array.from({ length: 5 }, (_, i) => ({
    _id: String(i),
    timestamp: new Date(base + i * 1000),
    eventType: 'authentication_failure',
    username: 'u',
  }));

  it('runs the detector the rule names, whatever the rule is called', async () => {
    const rule = { name: 'Totally custom label', detector: 'repeated_failures', eventType: 'authentication_failure', conditions: { threshold: 5, windowMinutes: 10 } };
    expect(await detectionService.evaluateRule(rule, failures)).toHaveLength(5);
  });

  it('a rule named like a built-in but set to field_match does not run the built-in logic', async () => {
    const rule = { name: 'Repeated Authentication Failures', detector: 'field_match', eventType: 'authentication_failure', conditions: { field: 'username', value: 'nobody' } };
    expect(await detectionService.evaluateRule(rule, failures)).toHaveLength(0);
  });
});

describe('detectNewSource', () => {
  it('does not alert on an account with no history, but alerts on a new source for a known one', async () => {
    const owner = new mongoose.Types.ObjectId();
    await Event.create({ timestamp: new Date(), source: 's', eventType: 'authentication_success', message: 'm', username: 'known', sourceIp: '10.0.0.1', importId: owner });
    const batch = [
      { _id: new mongoose.Types.ObjectId(), username: 'known', sourceIp: '10.9.9.9' },
      { _id: new mongoose.Types.ObjectId(), username: 'brand-new', sourceIp: '10.8.8.8' },
    ];

    const matched = await detectionService.detectNewSource({}, batch);

    expect(matched.map((e) => e.username)).toEqual(['known']);
  });
});

describe('session revocation', () => {
  const setup = async (email) => {
    const user = await User.create({ name: 'Test User', email, passwordHash: await User.hashPassword('LongEnoughPass123!'), role: 'analyst' });
    const res = { cookie: vi.fn(), clearCookie: vi.fn() };
    await authService.login(email, 'LongEnoughPass123!', false, mockReq, res);
    const cookie = (name) => res.cookie.mock.calls.find((c) => c[0] === name)[1];
    return { user, access: cookie('accessToken'), refresh: cookie('refreshToken'), res };
  };
  const callAuth = async (token) => {
    const res = mockRes();
    const next = vi.fn();
    await authenticate({ cookies: { accessToken: token }, headers: {} }, res, next);
    return { res, next };
  };

  it('stores only a hash of the refresh token', async () => {
    const { user, refresh } = await setup('hash@test.com');
    const stored = (await User.findById(user._id).select('+refreshToken')).refreshToken;

    expect(stored).not.toBe(refresh);
    expect(stored).toBe(authService.hashToken(refresh));
  });

  it('logout kills the access token that is still within its lifetime', async () => {
    const { user, access, res } = await setup('logout@test.com');
    expect((await callAuth(access)).next).toHaveBeenCalled();

    await authService.logout(user._id, res, mockReq);

    const after = await callAuth(access);
    expect(after.next).not.toHaveBeenCalled();
    expect(after.res.status).toHaveBeenCalledWith(401);
  });

  it('a password change kills existing access and refresh tokens', async () => {
    const { user, access, refresh } = await setup('pw@test.com');

    await authService.changePassword(user._id, 'LongEnoughPass123!', 'AnotherLongPass456!');

    expect((await callAuth(access)).next).not.toHaveBeenCalled();
    await expect(authService.refreshToken(refresh, mockReq)).rejects.toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
  });
});
