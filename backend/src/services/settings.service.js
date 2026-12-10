import { Settings } from '../models/Settings.js';
import { AuditLog } from '../models/index.js';
import { env } from '../config/environment.js';
import { AppError } from '../middleware/errorHandler.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';

export const DEFAULTS = Object.freeze({
  general: { platformName: 'CyberSentinel', timezone: 'UTC', dateFormat: 'YYYY-MM-DD' },
  security: { sessionTimeoutMinutes: 60, maxFailedAttempts: 5, lockoutMinutes: 15, passwordMinLength: 12 },
  retention: { eventsDays: 365, alertsDays: 730, incidentsDays: 1095, auditLogsDays: 365, importsDays: 90 },
  ai: { enabled: true, apiUrl: '', model: '' },
});

const CACHE_MS = 10_000;
let cache = null;
let cacheAt = 0;

const SECTIONS = Object.keys(DEFAULTS);

class SettingsService {
  invalidate() {
    cache = null;
  }

  // Effective settings: stored values over defaults. AI falls back to the
  // AI_* environment variables when nothing is stored, so existing
  // deployments keep working.
  async get() {
    if (cache && Date.now() - cacheAt < CACHE_MS) return cache;

    const doc = await Settings.findOne({ key: 'global' }).select('+ai.apiKeyEncrypted').lean();
    const merged = {};
    for (const section of SECTIONS) {
      merged[section] = { ...DEFAULTS[section] };
      for (const [k, v] of Object.entries(doc?.[section] ?? {})) {
        if (v !== undefined && v !== null && k !== 'apiKeyEncrypted') merged[section][k] = v;
      }
    }

    const storedKey = doc?.ai?.apiKeyEncrypted ? decryptSecret(doc.ai.apiKeyEncrypted) : null;
    merged.ai.apiUrl = merged.ai.apiUrl || env.AI_API_URL || '';
    merged.ai.model = merged.ai.model || env.AI_MODEL || 'gpt-4o-mini';
    merged.ai.apiKey = storedKey || env.AI_API_KEY || '';
    merged.ai.keySource = storedKey ? 'settings' : env.AI_API_KEY ? 'environment' : 'none';
    merged.ai.configured = !!(merged.ai.enabled && merged.ai.apiUrl && merged.ai.apiKey);

    cache = merged;
    cacheAt = Date.now();
    return merged;
  }

  // Shape returned to the browser: never contains the API key.
  async getPublic(isAdmin) {
    const s = await this.get();
    if (!isAdmin) return { general: s.general };
    const { apiKey, ...ai } = s.ai;
    return { ...s, ai: { ...ai, apiKeySet: !!apiKey } };
  }

  async update(section, patch, actorId, req) {
    if (!SECTIONS.includes(section)) {
      throw new AppError('Unknown settings section', 404, 'SETTINGS_SECTION_NOT_FOUND');
    }

    const set = { updatedBy: actorId };
    const unset = {};
    const changed = [];
    for (const [k, v] of Object.entries(patch)) {
      if (section === 'ai' && k === 'apiKey') {
        if (v) {
          set['ai.apiKeyEncrypted'] = encryptSecret(v);
          changed.push('apiKey');
        }
        continue;
      }
      if (section === 'ai' && k === 'clearApiKey') {
        if (v) {
          unset['ai.apiKeyEncrypted'] = '';
          changed.push('apiKey (cleared)');
        }
        continue;
      }
      set[`${section}.${k}`] = v;
      changed.push(k);
    }

    const update = { $set: set };
    if (Object.keys(unset).length) update.$unset = unset;
    await Settings.findOneAndUpdate({ key: 'global' }, update, { upsert: true, setDefaultsOnInsert: true });
    this.invalidate();

    try {
      await AuditLog.create({
        actorId,
        action: 'SETTINGS_CHANGED',
        resourceType: 'settings',
        metadata: { section, fields: changed },
        ipAddress: req?.ip,
        userAgent: req?.get?.('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }

    return this.getPublic(true);
  }

  async assertPasswordPolicy(password) {
    const { security } = await this.get();
    if (!password || password.length < security.passwordMinLength) {
      throw new AppError(
        `Password must be at least ${security.passwordMinLength} characters`,
        400,
        'PASSWORD_TOO_SHORT'
      );
    }
  }
}

export const settingsService = new SettingsService();
