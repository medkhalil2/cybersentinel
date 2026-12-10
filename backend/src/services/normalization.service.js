import crypto from 'node:crypto';
import { Event } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';

class NormalizationService {
  // Common field mappings for different sources
  static FIELD_MAPPINGS = {
    'linux-auth': {
      timestamp: ['timestamp', 'time', '@timestamp', 'date'],
      source: () => 'linux-auth',
      eventType: ['event_type', 'type', 'action'],
      severity: ['severity', 'level', 'priority'],
      username: ['user', 'username', 'account', 'login'],
      sourceIp: ['source_ip', 'ip', 'src_ip', 'remote_addr'],
      hostname: ['host', 'hostname', 'computer', 'machine'],
      message: ['message', 'msg', 'description', 'detail'],
    },
    'windows-auth': {
      timestamp: ['timestamp', 'time_created', '@timestamp'],
      source: () => 'windows-auth',
      eventType: ['event_id', 'event_type', 'task'],
      severity: ['level', 'severity'],
      username: ['target_user', 'subject_user', 'account_name'],
      sourceIp: ['source_ip', 'ip_address', 'client_address'],
      hostname: ['computer', 'hostname', 'workstation'],
      message: ['message', 'description'],
    },
    'web-access': {
      timestamp: ['timestamp', 'time', '@timestamp', 'date'],
      source: () => 'web-access',
      eventType: () => 'web_request',
      severity: () => 'informational',
      username: ['user', 'remote_user', 'auth_user'],
      sourceIp: ['client_ip', 'remote_addr', 'source_ip', 'ip'],
      hostname: ['host', 'server_name', 'hostname'],
      message: ['request', 'url', 'message'],
    },
    generic: {
      timestamp: ['timestamp', 'time', '@timestamp', 'date', 'event_time'],
      source: ['source', 'log_source', 'origin'],
      eventType: ['event_type', 'type', 'action', 'category'],
      severity: ['severity', 'level', 'priority', 'risk'],
      username: ['username', 'user', 'account', 'login', 'user_name'],
      sourceIp: ['source_ip', 'src_ip', 'ip', 'remote_ip', 'client_ip'],
      hostname: ['hostname', 'host', 'computer', 'machine', 'device'],
      message: ['message', 'msg', 'description', 'detail', 'summary'],
    },
  };

  // Severity normalization
  static SEVERITY_MAP = {
    critical: 'critical',
    high: 'high',
    error: 'high',
    warn: 'medium',
    warning: 'medium',
    medium: 'medium',
    info: 'low',
    information: 'low',
    informational: 'informational',
    low: 'low',
    debug: 'informational',
    trace: 'informational',
    emergency: 'critical',
    alert: 'high',
    notice: 'low',
  };

  // Event type normalization
  static EVENT_TYPE_MAP = {
    // Authentication events
    'failed_login': 'authentication_failure',
    'login_failure': 'authentication_failure',
    'auth_failure': 'authentication_failure',
    'authentication_failed': 'authentication_failure',
    'successful_login': 'authentication_success',
    'login_success': 'authentication_success',
    'auth_success': 'authentication_success',
    'authentication_succeeded': 'authentication_success',
    'logout': 'authentication_logout',
    'user_logout': 'authentication_logout',
    'account_locked': 'account_lockout',
    'account_unlock': 'account_unlock',
    'password_change': 'password_change',
    'password_reset': 'password_reset',
    'mfa_failure': 'mfa_failure',
    'mfa_success': 'mfa_success',

    // Authorization events
    'access_denied': 'access_denied',
    'privilege_escalation': 'privilege_escalation',
    'permission_change': 'permission_change',
    'role_change': 'role_change',

    // System events
    'process_start': 'process_start',
    'process_end': 'process_end',
    'service_start': 'service_start',
    'service_stop': 'service_stop',
    'system_boot': 'system_boot',
    'system_shutdown': 'system_shutdown',

    // Network events
    'connection': 'network_connection',
    'firewall_block': 'firewall_block',
    'firewall_allow': 'firewall_allow',
    'intrusion_attempt': 'intrusion_attempt',
    'port_scan': 'port_scan',

    // File events
    'file_access': 'file_access',
    'file_modification': 'file_modification',
    'file_deletion': 'file_deletion',
    'file_creation': 'file_creation',

    // Web events
    'web_request': 'web_request',
    'web_attack': 'web_attack',
    'sql_injection': 'sql_injection',
    'xss_attempt': 'xss_attempt',
  };

  // Normalize a single event record
  static normalizeEvent(rawEvent, sourceType = 'generic', importId = null) {
    const mappings = this.FIELD_MAPPINGS[sourceType] || this.FIELD_MAPPINGS.generic;
    const normalized = {};

    // Extract timestamp
    normalized.timestamp = this.parseTimestamp(this.extractField(rawEvent, mappings.timestamp));

    // Extract source
    normalized.source = typeof mappings.source === 'function' 
      ? mappings.source() 
      : this.extractField(rawEvent, mappings.source) || sourceType;

    // Extract event type
    const rawEventType = this.extractField(rawEvent, mappings.eventType);
    normalized.eventType = this.normalizeEventType(rawEventType);

    // Extract severity
    const rawSeverity = this.extractField(rawEvent, mappings.severity);
    normalized.severity = this.normalizeSeverity(rawSeverity);

    // Extract username
    normalized.username = this.extractField(rawEvent, mappings.username);

    // Extract source IP
    normalized.sourceIp = this.extractField(rawEvent, mappings.sourceIp);

    // Extract hostname
    normalized.hostname = this.extractField(rawEvent, mappings.hostname);

    // Extract message
    normalized.message = this.extractField(rawEvent, mappings.message) 
      || JSON.stringify(rawEvent).substring(0, 500);

    // Store raw event
    normalized.rawEvent = rawEvent;

    // Generate tags
    normalized.tags = this.generateTags(normalized);

    // Import ID
    if (importId) {
      normalized.importId = importId;
    }

    return normalized;
  }

  // Extract field from object using multiple possible keys
  static extractField(obj, possibleKeys) {
    if (!obj || typeof obj !== 'object') return null;
    
    if (typeof possibleKeys === 'function') return possibleKeys();
    
    const keys = Array.isArray(possibleKeys) ? possibleKeys : [possibleKeys];
    
    for (const key of keys) {
      const value = this.getNestedValue(obj, key);
      if (value !== undefined && value !== null && value !== '') {
        return value;
      }
    }
    return null;
  }

  // Get nested value using dot notation
  static getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  // Normalize severity
  static normalizeSeverity(raw) {
    if (!raw) return 'informational';
    const normalized = String(raw).toLowerCase().trim();
    return this.SEVERITY_MAP[normalized] || 'informational';
  }

  // Normalize event type
  static normalizeEventType(raw) {
    if (!raw) return 'unknown';
    const normalized = String(raw).toLowerCase().trim();
    return this.EVENT_TYPE_MAP[normalized] || normalized;
  }

  // Generate tags for filtering/search
  static generateTags(event) {
    const tags = [];
    
    if (event.eventType) tags.push(event.eventType);
    if (event.source) tags.push(event.source);
    if (event.severity) tags.push(event.severity);
    
    // Add category tags
    if (event.eventType?.includes('authentication') || event.eventType?.includes('login')) {
      tags.push('authentication');
    }
    if (event.eventType?.includes('access') || event.eventType?.includes('permission')) {
      tags.push('authorization');
    }
    if (event.eventType?.includes('network') || event.eventType?.includes('firewall')) {
      tags.push('network');
    }
    if (event.eventType?.includes('file')) {
      tags.push('filesystem');
    }
    if (event.eventType?.includes('web') || event.eventType?.includes('http')) {
      tags.push('web');
    }
    
    return [...new Set(tags)]; // Remove duplicates
  }

  // Batch normalize events
  static normalizeEvents(records, sourceType, importId) {
    const results = {
      events: [],
      errors: [],
    };

    for (let i = 0; i < records.length; i++) {
      try {
        const normalized = this.normalizeEvent(records[i], sourceType, importId);
        
        // Validate required fields
        if (!normalized.timestamp || !(normalized.timestamp instanceof Date) || isNaN(normalized.timestamp.getTime())) {
          throw new Error('Invalid timestamp');
        }
        if (!normalized.message) {
          throw new Error('Missing message');
        }

        results.events.push({ ...normalized, fingerprint: this.fingerprint(normalized) });
      } catch (err) {
        results.errors.push({
          line: i + 1,
          message: `Normalization error: ${err.message}`,
          rawData: records[i],
        });
      }
    }

    return results;
  }

  // Stable identity of an event: the same log line imported twice (or in two
  // overlapping exports) yields the same hash.
  static fingerprint(event) {
    const parts = [
      event.timestamp.toISOString(),
      event.source,
      event.eventType,
      event.username,
      event.sourceIp,
      event.hostname,
      event.message,
    ];
    return crypto.createHash('sha256').update(parts.map((p) => p ?? '').join('\u0000')).digest('hex');
  }

  // Dates arrive as ISO strings, Date objects, or epoch numbers (seconds or
  // milliseconds, as number or as CSV text). A missing value means "now".
  static parseTimestamp(raw) {
    if (raw === null || raw === undefined) return new Date();
    if (raw instanceof Date) return raw;
    if (typeof raw === 'number' || (typeof raw === 'string' && /^\d{9,13}$/.test(raw.trim()))) {
      const n = Number(raw);
      return new Date(n < 1e11 ? n * 1000 : n);
    }
    return new Date(raw);
  }

  // Save normalized events to database. Returns how many were stored, how many
  // were skipped as already present (same fingerprint), and rows the schema
  // rejected.
  static async saveEvents(events, importId, userId, req) {
    if (events.length === 0) return { saved: 0, duplicates: 0, errors: [] };

    // insertMany would silently drop schema-invalid documents, so validate
    // up front and report them.
    const valid = [];
    const errors = [];
    events.forEach((event, i) => {
      const invalid = new Event(event).validateSync();
      if (invalid) {
        errors.push({ line: i + 1, message: `Validation error: ${invalid.message}`, rawData: event.rawEvent });
      } else {
        valid.push(event);
      }
    });

    let saved = 0;
    let duplicates = 0;
    if (valid.length > 0) {
      try {
        saved = (await Event.insertMany(valid, { ordered: false })).length;
      } catch (error) {
        // With ordered:false Mongo stores everything it can and reports the
        // rest. Duplicate-key (11000) failures are expected; anything else is real.
        const writeErrors = error.writeErrors ?? [];
        const onlyDuplicates = writeErrors.length > 0 && writeErrors.every((w) => (w.code ?? w.err?.code) === 11000);
        if (!onlyDuplicates) throw error;
        saved = error.insertedDocs?.length ?? error.result?.insertedCount ?? 0;
        duplicates = writeErrors.length;
      }
    }

    await this.logAudit('EVENT_CREATED', userId, {
      importId,
      count: saved,
      duplicates,
      rejected: errors.length,
    }, req);

    return { saved, duplicates, errors };
  }

  // Audit logging
  static async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'event',
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const normalizationService = NormalizationService;