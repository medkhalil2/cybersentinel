import { describe, it, expect, beforeEach } from 'vitest';
import { settingsService, DEFAULTS } from '../services/settings.service.js';
import { Settings, Event, Alert, AuditLog, User } from '../models/index.js';
import { runRetention } from '../services/retention.service.js';
import mongoose from 'mongoose';

const logger = { info: () => {}, error: () => {} };
const actorId = new mongoose.Types.ObjectId();

describe('SettingsService', () => {
  beforeEach(async () => {
    await Settings.deleteMany({});
    settingsService.invalidate();
  });

  it('returns defaults when nothing is stored', async () => {
    const s = await settingsService.get();
    expect(s.security.maxFailedAttempts).toBe(DEFAULTS.security.maxFailedAttempts);
    expect(s.ai.configured).toBe(false);
  });

  it('stores a partial update without touching other fields', async () => {
    await settingsService.update('security', { lockoutMinutes: 45 }, actorId, null);
    const s = await settingsService.get();
    expect(s.security.lockoutMinutes).toBe(45);
    expect(s.security.maxFailedAttempts).toBe(DEFAULTS.security.maxFailedAttempts);
  });

  it('keeps the AI key encrypted at rest and out of the public view', async () => {
    const pub = await settingsService.update(
      'ai',
      { apiUrl: 'https://llm.example.com/v1/chat/completions', model: 'm', apiKey: 'sk-secret-value' },
      actorId,
      null
    );

    expect(pub.ai.apiKeySet).toBe(true);
    expect(JSON.stringify(pub)).not.toContain('sk-secret-value');

    const raw = await Settings.findOne({ key: 'global' }).select('+ai.apiKeyEncrypted').lean();
    expect(raw.ai.apiKeyEncrypted).toBeTruthy();
    expect(raw.ai.apiKeyEncrypted).not.toContain('sk-secret-value');

    const effective = await settingsService.get();
    expect(effective.ai.apiKey).toBe('sk-secret-value');
    expect(effective.ai.configured).toBe(true);
  });

  it('leaves the stored key alone when the form submits an empty key, and clears it on request', async () => {
    await settingsService.update('ai', { apiUrl: 'https://llm.example.com/v1', apiKey: 'sk-one' }, actorId, null);
    await settingsService.update('ai', { model: 'other', apiKey: '' }, actorId, null);
    expect((await settingsService.get()).ai.apiKey).toBe('sk-one');

    await settingsService.update('ai', { clearApiKey: true }, actorId, null);
    expect((await settingsService.get()).ai.configured).toBe(false);
  });

  it('records the change in the audit log without the secret value', async () => {
    await AuditLog.deleteMany({});
    await settingsService.update('ai', { apiKey: 'sk-audit-check' }, actorId, null);
    const entry = await AuditLog.findOne({ action: 'SETTINGS_CHANGED' }).lean();
    expect(entry.metadata.fields).toEqual(['apiKey']);
    expect(JSON.stringify(entry)).not.toContain('sk-audit-check');
  });
});

describe('runRetention', () => {
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await Settings.deleteMany({});
    settingsService.invalidate();
    await Alert.deleteMany({});
  });

  it('purges only closed alerts past retention and keeps open ones', async () => {
    const base = {
      title: 't',
      description: 'd',
      severity: 'low',
      ruleId: new mongoose.Types.ObjectId(),
      firstSeen: new Date(),
      lastSeen: new Date(),
    };
    const [oldResolved, oldOpen, freshResolved] = await Alert.insertMany([
      { ...base, status: 'resolved' },
      { ...base, status: 'new' },
      { ...base, status: 'resolved' },
    ]);
    // Alert retention default is 730 days; age two of them past it.
    await Alert.collection.updateMany(
      { _id: { $in: [oldResolved._id, oldOpen._id] } },
      { $set: { createdAt: daysAgo(800) } }
    );

    const result = await runRetention(logger);

    expect(result.alerts).toBe(1);
    const remaining = (await Alert.find({}).lean()).map((a) => a._id.toString());
    expect(remaining).toContain(oldOpen._id.toString());
    expect(remaining).toContain(freshResolved._id.toString());
    expect(remaining).not.toContain(oldResolved._id.toString());
  });

  it('honours a shortened retention window from settings', async () => {
    await Event.deleteMany({});
    await Event.collection.insertOne({
      timestamp: daysAgo(40),
      createdAt: daysAgo(40),
      source: 's',
      eventType: 'authentication_failure',
      severity: 'low',
    });

    await runRetention(logger);
    expect(await Event.countDocuments()).toBe(1); // default 365 days keeps it

    await settingsService.update('retention', { eventsDays: 30 }, actorId, null);
    const result = await runRetention(logger);
    expect(result.events).toBe(1);
  });
});
