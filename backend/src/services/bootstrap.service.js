import crypto from 'node:crypto';
import { User, DetectionRule, AuditLog } from '../models/index.js';
import { env } from '../config/environment.js';
import { DEFAULT_RULES } from '../config/defaultRules.js';
import { LEGACY_DETECTOR_BY_NAME } from '../config/detectors.js';

// First-run setup for a fresh self-hosted install. Idempotent: does nothing
// once users and rules exist, so it never overwrites an operator's data.
export async function bootstrap(logger) {
  let admin = await User.findOne({ role: 'admin' });

  if (!(await User.estimatedDocumentCount())) {
    const email = env.ADMIN_EMAIL || 'admin@cybersentinel.local';
    const generated = !env.ADMIN_PASSWORD;
    const password = env.ADMIN_PASSWORD || crypto.randomBytes(15).toString('base64url');

    admin = await User.create({
      name: 'Administrator',
      email,
      passwordHash: await User.hashPassword(password),
      role: 'admin',
    });

    if (generated) {
      // Shown once: only the hash is stored. Set ADMIN_PASSWORD to choose one.
      logger.warn(`First start: created administrator ${email} with password: ${password}`);
      logger.warn('Change this password after signing in.');
    } else {
      logger.info(`First start: created administrator ${email}`);
    }
  }

  if (admin && !(await DetectionRule.estimatedDocumentCount())) {
    await DetectionRule.insertMany(DEFAULT_RULES.map((rule) => ({ ...rule, createdBy: admin._id })));
    logger.info(`Installed ${DEFAULT_RULES.length} built-in detection rules`);
  }

  // Rules saved before `detector` existed were dispatched by name. Pin each to
  // its detector once; anything else becomes a plain field matcher.
  for (const [name, detector] of Object.entries(LEGACY_DETECTOR_BY_NAME)) {
    await DetectionRule.updateMany({ name, detector: { $exists: false } }, { $set: { detector } });
  }
  await DetectionRule.updateMany({ detector: { $exists: false } }, { $set: { detector: 'field_match' } });

  // Audit-log expiry is governed by the retention setting. Older installs
  // carry a fixed one-year TTL index that would override it.
  try {
    for (const index of await AuditLog.collection.indexes()) {
      if (index.expireAfterSeconds !== undefined) {
        await AuditLog.collection.dropIndex(index.name);
        logger.info(`Dropped fixed audit-log TTL index ${index.name}`);
      }
    }
  } catch (error) {
    if (error.codeName !== 'NamespaceNotFound') throw error;
  }
}
