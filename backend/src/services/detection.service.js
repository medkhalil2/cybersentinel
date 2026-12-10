import { Event } from '../models/index.js';
import { DetectionRule } from '../models/index.js';
import { Alert } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';

// First sliding window (from one event, `windowMs` long) that holds at least
// `threshold` events, as the events inside it; [] if none does. One pass over
// the sorted events instead of re-filtering the whole group per event, which
// is quadratic and stalls the server on a 10k-row file from one IP.
const firstDenseWindow = (groupEvents, threshold, windowMs) => {
  const sorted = groupEvents
    .map((event) => ({ event, time: new Date(event.timestamp).getTime() }))
    .sort((a, b) => a.time - b.time);

  let end = 0; // exclusive; only ever moves forward
  for (let start = 0; start < sorted.length; start++) {
    if (end < start) end = start;
    while (end < sorted.length && sorted[end].time <= sorted[start].time + windowMs) end++;
    if (end - start >= threshold) return sorted.slice(start, end).map((x) => x.event);
  }
  return [];
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':');
  return parseInt(h, 10) * 60 + parseInt(m || '0', 10);
};

class DetectionService {
  // Evaluate all enabled rules against new events
  static async evaluateEvents(events, req) {
    const enabledRules = await DetectionRule.find({ enabled: true }).lean();
    if (enabledRules.length === 0) return [];

    const alerts = [];

    for (const rule of enabledRules) {
      const matchedEvents = await this.evaluateRule(rule, events);
      if (matchedEvents.length > 0) {
        const alert = await this.createAlert(rule, matchedEvents, req);
        alerts.push(alert);
      }
    }

    return alerts;
  }

  // Evaluate a single rule against events. The rule's `detector` picks the
  // logic; the name is only a label.
  static async evaluateRule(rule, events) {
    // This detector correlates failures with successes, so it needs both
    // event types. Filtering to the rule's own eventType first would leave it
    // with successes only and it could never match.
    if (rule.detector === 'success_after_failures') {
      const authEvents = events.filter(
        e => e.eventType === 'authentication_success' || e.eventType === 'authentication_failure'
      );
      if (authEvents.length === 0) return [];
      return this.detectSuccessAfterFailures(rule, authEvents);
    }

    const relevantEvents = events.filter(e => e.eventType === rule.eventType);

    if (relevantEvents.length === 0) return [];

    switch (rule.detector) {
      case 'repeated_failures':
        return this.detectRepeatedFailures(rule, relevantEvents);
      case 'unusual_login_time':
        return this.detectUnusualLoginTime(rule, relevantEvents);
      case 'disabled_account_activity':
        return this.detectDisabledAccountActivity(rule, relevantEvents);
      case 'unusual_volume':
        return this.detectUnusualVolume(rule, relevantEvents);
      case 'privileged_change':
        return this.detectPrivilegedChange(rule, relevantEvents);
      case 'new_source':
        return this.detectNewSource(rule, relevantEvents);
      default:
        return this.evaluateGenericRule(rule, relevantEvents);
    }
  }

  // Rule: Repeated Authentication Failures
  static detectRepeatedFailures(rule, events) {
    const { threshold = 5, windowMinutes = 10 } = rule.conditions;
    const windowMs = windowMinutes * 60 * 1000;
    const grouped = new Map();

    for (const event of events) {
      const key = event.username || event.sourceIp;
      if (!key) continue;

      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(event);
    }

    const matched = [];
    for (const groupEvents of grouped.values()) {
      matched.push(...firstDenseWindow(groupEvents, threshold, windowMs));
    }

    return [...new Set(matched)];
  }

  // Rule: Successful Login After Repeated Failures
  static async detectSuccessAfterFailures(rule, events) {
    const { threshold = 3, windowMinutes = 15 } = rule.conditions;
    const windowMs = windowMinutes * 60 * 1000;
    
    // Separate failures and successes
    const failures = events.filter(e => e.eventType === 'authentication_failure');
    const successes = events.filter(e => e.eventType === 'authentication_success');
    
    if (failures.length === 0 || successes.length === 0) return [];

    // Group failures by username/ip
    const failureGroups = new Map();
    for (const failure of failures) {
      const key = failure.username || failure.sourceIp;
      if (!key) continue;
      if (!failureGroups.has(key)) failureGroups.set(key, []);
      failureGroups.get(key).push(failure);
    }

    const matched = [];
    for (const success of successes) {
      const key = success.username || success.sourceIp;
      if (!key || !failureGroups.has(key)) continue;

      const userFailures = failureGroups.get(key);
      const successTime = new Date(success.timestamp).getTime();
      const windowStart = successTime - windowMs;
      
      const recentFailures = userFailures.filter(f => 
        new Date(f.timestamp).getTime() >= windowStart &&
        new Date(f.timestamp).getTime() <= successTime
      );

      if (recentFailures.length >= threshold) {
        matched.push(success, ...recentFailures);
      }
    }

    return [...new Set(matched)];
  }

  // Rule: Unusual Login Time
  static detectUnusualLoginTime(rule, events) {
    const { timeRange = {} } = rule.conditions;
    const { start = '08:00', end = '18:00', timezone = 'UTC' } = timeRange;
    const startMin = toMinutes(start);
    const endMin = toMinutes(end);

    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    } catch {
      formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    }

    return events.filter(event => {
      const parts = formatter.formatToParts(new Date(event.timestamp));
      const minute = Number(parts.find(p => p.type === 'hour').value) * 60 + Number(parts.find(p => p.type === 'minute').value);
      // start > end is a window that crosses midnight (e.g. a 22:00-06:00 night shift)
      const normal = startMin <= endMin
        ? minute >= startMin && minute < endMin
        : minute >= startMin || minute < endMin;
      return !normal;
    });
  }

  // Rule: Disabled Account Activity
  static async detectDisabledAccountActivity(rule, events) {
    const { disabledIndicators = ['disabled', 'locked', 'deactivated', 'suspended'] } = rule.conditions;
    
    return events.filter(event => {
      const message = (event.message || '').toLowerCase();
      return disabledIndicators.some(indicator => message.includes(indicator)) ||
             (event.rawEvent && event.rawEvent.account_status && 
              disabledIndicators.some(indicator => 
                String(event.rawEvent.account_status).toLowerCase().includes(indicator)));
    });
  }

  // Rule: Unusual Event Volume
  static detectUnusualVolume(rule, events) {
    const { threshold = 100, windowMinutes = 5 } = rule.conditions;
    const windowMs = windowMinutes * 60 * 1000;
    const grouped = new Map();

    for (const event of events) {
      const key = event.source;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(event);
    }

    const matched = [];
    for (const sourceEvents of grouped.values()) {
      matched.push(...firstDenseWindow(sourceEvents, threshold, windowMs));
    }

    return [...new Set(matched)];
  }

  // Rule: Privileged Account Change
  static detectPrivilegedChange(rule, events) {
    const { privilegedKeywords = ['admin', 'root', 'administrator', 'sudo', 'privilege', 'role'] } = rule.conditions;
    
    return events.filter(e => 
      e.eventType?.includes('privilege') ||
      e.eventType?.includes('role') ||
      e.message?.toLowerCase().includes('privilege') ||
      e.message?.toLowerCase().includes('admin') ||
      (e.username && privilegedKeywords.some(k => e.username.toLowerCase().includes(k)))
    );
  }

  // Rule: New Source for Account
  static async detectNewSource(rule, events) {
    const usernames = [...new Set(events.map(e => e.username).filter(Boolean))];
    if (usernames.length === 0) return [];

    // Check historical events for these usernames
    const historicalEvents = await Event.find({
      username: { $in: usernames },
      _id: { $nin: events.map(e => e._id) },
    }).select('username sourceIp hostname').lean();

    const knownSources = new Map();
    for (const hist of historicalEvents) {
      const key = hist.username;
      if (!knownSources.has(key)) knownSources.set(key, new Set());
      if (hist.sourceIp) knownSources.get(key).add(hist.sourceIp);
      if (hist.hostname) knownSources.get(key).add(hist.hostname);
    }

    const matched = [];
    for (const event of events) {
      if (!event.username) continue;
      // No history for this account: nothing to compare against, so its first
      // events set the baseline instead of every one raising an alert.
      const known = knownSources.get(event.username);
      if (!known) continue;
      const currentSource = event.sourceIp || event.hostname;
      
      if (currentSource && !known.has(currentSource)) {
        matched.push(event);
      }
    }

    return matched;
  }

  // Generic rule evaluation (extensible)
  static evaluateGenericRule(rule, events) {
    const { conditions } = rule;
    return events.filter(event => {
      // Simple field matching
      if (conditions.field && conditions.value !== undefined) {
        const fieldValue = event[conditions.field];
        if (fieldValue !== conditions.value) return false;
      }
      return true;
    });
  }

  // Create alert from matched events
  static async createAlert(rule, matchedEvents, req) {
    const eventIds = matchedEvents.map(e => e._id);
    const firstSeen = new Date(Math.min(...matchedEvents.map(e => new Date(e.timestamp).getTime())));
    const lastSeen = new Date(Math.max(...matchedEvents.map(e => new Date(e.timestamp).getTime())));

    // Build metadata dynamically based on rule conditions
    const metadata = {
      matchedCount: matchedEvents.length,
    };

    // Add rule-specific metadata if available
    if (rule.conditions) {
      if (rule.conditions.threshold) metadata.threshold = rule.conditions.threshold;
      if (rule.conditions.windowMinutes) metadata.windowMinutes = rule.conditions.windowMinutes;
      if (rule.conditions.timeRange) metadata.timeRange = rule.conditions.timeRange;
      if (rule.conditions.disabledIndicators) metadata.disabledIndicators = rule.conditions.disabledIndicators;
      if (rule.conditions.privilegedKeywords) metadata.privilegedKeywords = rule.conditions.privilegedKeywords;
    }

    const alert = await Alert.create({
      title: rule.name,
      description: rule.description,
      severity: rule.severity,
      status: 'new',
      ruleId: rule._id,
      eventIds,
      firstSeen,
      lastSeen,
      metadata,
    });

    await this.logAudit('ALERT_CREATED', req.userId, {
      alertId: alert._id,
      ruleId: rule._id,
      ruleName: rule.name,
      severity: rule.severity,
      eventCount: eventIds.length,
    }, req);

    return alert;
  }

  // Test rule against sample events
  static async testRule(ruleConfig, sampleEvents) {
    const tempRule = {
      ...ruleConfig,
      _id: 'test',
      enabled: true,
    };
    return this.evaluateRule(tempRule, sampleEvents);
  }

  // Audit logging
  static async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'detection',
        metadata,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      // Don't throw on audit failures
      console.error('Audit log failed:', error);
    }
  }
}

export const detectionService = DetectionService;