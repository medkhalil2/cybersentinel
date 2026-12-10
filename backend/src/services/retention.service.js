import { Event, Alert, Incident, Import, AuditLog } from '../models/index.js';
import { settingsService } from './settings.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const RUN_INTERVAL_MS = 6 * 60 * 60 * 1000;

const cutoff = (days) => new Date(Date.now() - days * DAY_MS);

// Deletes records older than the configured retention windows. Open alerts
// and incidents are never purged: only closed work ages out.
export async function runRetention(logger) {
  const { retention } = await settingsService.get();

  const results = {
    events: (await Event.deleteMany({ createdAt: { $lt: cutoff(retention.eventsDays) } })).deletedCount,
    alerts: (await Alert.deleteMany({
      status: { $in: ['resolved', 'false_positive'] },
      createdAt: { $lt: cutoff(retention.alertsDays) },
    })).deletedCount,
    incidents: (await Incident.deleteMany({
      status: 'resolved',
      createdAt: { $lt: cutoff(retention.incidentsDays) },
    })).deletedCount,
    imports: (await Import.deleteMany({ createdAt: { $lt: cutoff(retention.importsDays) } })).deletedCount,
    auditLogs: (await AuditLog.deleteMany({ createdAt: { $lt: cutoff(retention.auditLogsDays) } })).deletedCount,
  };

  const total = Object.values(results).reduce((a, b) => a + b, 0);
  if (total > 0) logger.info('Retention purge completed', results);
  return results;
}

export function scheduleRetention(logger) {
  const run = () => runRetention(logger).catch((error) => logger.error('Retention purge failed', { error: error.message }));
  run();
  return setInterval(run, RUN_INTERVAL_MS).unref();
}
