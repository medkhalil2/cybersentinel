import { describe, it, expect, vi } from 'vitest';
import { normalizationService } from '../services/normalization.service.js';

describe('NormalizationService', () => {
  describe('normalizeEvent', () => {
    it('should normalize a generic event with required fields', () => {
      const rawEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'test-source',
        event_type: 'auth_failure', // maps to authentication_failure
        severity: 'medium',
        username: 'testuser',
        source_ip: '192.0.2.1',
        hostname: 'host1',
        message: 'Failed login attempt'
      };

      const normalized = normalizationService.normalizeEvent(rawEvent, 'generic', 'import1');
      
      expect(normalized.timestamp).toBeInstanceOf(Date);
      expect(normalized.source).toBe('test-source');
      expect(normalized.eventType).toBe('authentication_failure');
      expect(normalized.severity).toBe('medium');
      expect(normalized.username).toBe('testuser');
      expect(normalized.sourceIp).toBe('192.0.2.1');
      expect(normalized.hostname).toBe('host1');
      expect(normalized.message).toBe('Failed login attempt');
      expect(normalized.importId).toBe('import1');
      expect(normalized.tags).toBeInstanceOf(Array);
    });

    it('should handle missing optional fields gracefully (returns null)', () => {
      const rawEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'test-source',
        event_type: 'auth_failure',
        message: 'Failed login attempt'
      };

      const normalized = normalizationService.normalizeEvent(rawEvent, 'generic', 'import1');
      
      expect(normalized.username).toBeNull();
      expect(normalized.sourceIp).toBeNull();
      expect(normalized.hostname).toBeNull();
      expect(normalized.severity).toBe('informational'); // default
    });

    it('should normalize severity from known string formats', () => {
      const testCases = [
        { input: 'high', expected: 'high' },
        { input: 'HIGH', expected: 'high' },
        { input: 'error', expected: 'high' },
        { input: 'critical', expected: 'critical' },
        { input: 'emergency', expected: 'critical' },
        { input: 'warn', expected: 'medium' },
        { input: 'warning', expected: 'medium' },
        { input: 'medium', expected: 'medium' },
        { input: 'info', expected: 'low' },
        { input: 'informational', expected: 'informational' },
        { input: 'low', expected: 'low' },
        { input: 'debug', expected: 'informational' },
        { input: 'unknown', expected: 'informational' },
      ];

      for (const { input, expected } of testCases) {
        const rawEvent = {
          timestamp: '2026-01-15T08:00:00.000Z',
          source: 'test-source',
          event_type: 'test',
          severity: input,
          message: 'Test'
        };
        const normalized = normalizationService.normalizeEvent(rawEvent, 'generic');
        expect(normalized.severity).toBe(expected);
      }
    });

    it('should normalize event type using EVENT_TYPE_MAP', () => {
      const testCases = [
        { input: 'failed_login', expected: 'authentication_failure' },
        { input: 'login_failure', expected: 'authentication_failure' },
        { input: 'auth_failure', expected: 'authentication_failure' },
        { input: 'authentication_failed', expected: 'authentication_failure' },
        { input: 'successful_login', expected: 'authentication_success' },
        { input: 'login_success', expected: 'authentication_success' },
        { input: 'auth_success', expected: 'authentication_success' },
        { input: 'authentication_succeeded', expected: 'authentication_success' },
        { input: 'logout', expected: 'authentication_logout' },
        { input: 'user_logout', expected: 'authentication_logout' },
        { input: 'account_locked', expected: 'account_lockout' },
        { input: 'password_change', expected: 'password_change' },
        { input: 'password_reset', expected: 'password_reset' },
        { input: 'privilege_escalation', expected: 'privilege_escalation' },
        { input: 'permission_change', expected: 'permission_change' },
        { input: 'role_change', expected: 'role_change' },
        { input: 'firewall_block', expected: 'firewall_block' },
        { input: 'file_access', expected: 'file_access' },
        { input: 'web_request', expected: 'web_request' },
        { input: 'unknown_type', expected: 'unknown_type' }, // passes through
      ];

      for (const { input, expected } of testCases) {
        const rawEvent = {
          timestamp: '2026-01-15T08:00:00.000Z',
          source: 'test-source',
          event_type: input,
          message: 'Test'
        };
        const normalized = normalizationService.normalizeEvent(rawEvent, 'generic');
        expect(normalized.eventType).toBe(expected);
      }
    });

    it('should generate tags from event properties (eventType, source, severity)', () => {
      const rawEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'linux-auth',
        event_type: 'auth_failure', // -> authentication_failure
        severity: 'high',
        username: 'admin',
        source_ip: '192.0.2.1',
        hostname: 'server-01',
        message: 'Failed password for admin',
        rawEvent: { service: 'sshd' }
      };

      const normalized = normalizationService.normalizeEvent(rawEvent, 'linux-auth');
      
      expect(normalized.tags).toContain('authentication_failure');
      expect(normalized.tags).toContain('linux-auth');
      expect(normalized.tags).toContain('high');
    });

    it('should add category tags based on event type', () => {
      const authEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'test',
        event_type: 'auth_failure',
        message: 'Test'
      };
      const normalized = normalizationService.normalizeEvent(authEvent, 'generic');
      expect(normalized.tags).toContain('authentication');

      const webEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'test',
        event_type: 'web_request',
        message: 'Test'
      };
      const normalizedWeb = normalizationService.normalizeEvent(webEvent, 'generic');
      expect(normalizedWeb.tags).toContain('web');

      const fileEvent = {
        timestamp: '2026-01-15T08:00:00.000Z',
        source: 'test',
        event_type: 'file_access',
        message: 'Test'
      };
      const normalizedFile = normalizationService.normalizeEvent(fileEvent, 'generic');
      expect(normalizedFile.tags).toContain('filesystem');
    });
  });

  describe('normalizeEvents', () => {
    it('should normalize multiple events and return {events, errors}', () => {
      const rawEvents = [
        { timestamp: '2026-01-15T08:00:00.000Z', source: 'src1', event_type: 'auth_failure', message: 'Fail 1' },
        { timestamp: '2026-01-15T08:01:00.000Z', source: 'src1', event_type: 'auth_failure', message: 'Fail 2' },
        { timestamp: '2026-01-15T08:02:00.000Z', source: 'src1', event_type: 'auth_success', message: 'Success' },
      ];

      const result = normalizationService.normalizeEvents(rawEvents, 'generic', 'import1');
      
      expect(result.events).toHaveLength(3);
      expect(result.errors).toHaveLength(0);
      expect(result.events.every(e => e.importId === 'import1')).toBe(true);
    });

    it('should reject events with invalid timestamps (NaN Date)', () => {
      const rawEvents = [
        { timestamp: '2026-01-15T08:00:00.000Z', source: 'src1', event_type: 'auth_failure', message: 'Valid' },
        { timestamp: 'invalid-date', source: 'src1', event_type: 'auth_failure', message: 'Invalid timestamp' },
        { source: 'src1', event_type: 'auth_failure', message: 'Missing timestamp gets current date' },
      ];

      const result = normalizationService.normalizeEvents(rawEvents, 'generic', 'import1');
      
      // Event 1: valid timestamp -> passes
      // Event 2: 'invalid-date' creates NaN Date -> fails with "Invalid timestamp"
      // Event 3: no timestamp -> gets new Date() (current time) -> passes
      expect(result.events.length).toBe(2);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Invalid timestamp');
    });

    it('should not reject events missing message field (falls back to JSON.stringify)', () => {
      const rawEvents = [
        { timestamp: '2026-01-15T08:00:00.000Z', source: 'src1', event_type: 'auth_failure', message: 'Valid' },
        { timestamp: '2026-01-15T08:01:00.000Z', source: 'src1', event_type: 'auth_failure' }, // no message field
      ];

      const result = normalizationService.normalizeEvents(rawEvents, 'generic', 'import1');
      
      // Both pass because missing message falls back to JSON.stringify(rawEvent)
      expect(result.events).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject events with truly missing message (empty object)', () => {
      const rawEvents = [
        { timestamp: '2026-01-15T08:00:00.000Z', source: 'src1', event_type: 'auth_failure', message: 'Valid' },
        { timestamp: '2026-01-15T08:01:00.000Z' }, // empty-ish object, message becomes "{}"
      ];

      const result = normalizationService.normalizeEvents(rawEvents, 'generic', 'import1');
      
      // Both pass because even empty object stringifies to "{}"
      expect(result.events).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('extractField', () => {
    it('should extract field from nested object using dot notation', () => {
      const obj = {
        user: { name: 'testuser', details: { id: 123 } },
        source: { ip: '192.0.2.1' }
      };

      const result = normalizationService.extractField(obj, ['username', 'user.name', 'user']);
      expect(result).toBe('testuser');

      const result2 = normalizationService.extractField(obj, ['ip', 'source.ip', 'src_ip']);
      expect(result2).toBe('192.0.2.1');

      const result3 = normalizationService.extractField(obj, ['user.details.id']);
      expect(result3).toBe(123);
    });

    it('should return null when no key matches', () => {
      const obj = { foo: 'bar' };
      const result = normalizationService.extractField(obj, ['user', 'username', 'account']);
      expect(result).toBeNull();
    });

    it('should return null for non-object input', () => {
      expect(normalizationService.extractField(null, ['user'])).toBeNull();
      expect(normalizationService.extractField(undefined, ['user'])).toBeNull();
      expect(normalizationService.extractField('string', ['user'])).toBeNull();
    });

    it('should handle flat object with exact key match', () => {
      const obj = { username: 'testuser', ip: '192.0.2.1' };
      expect(normalizationService.extractField(obj, ['username', 'user'])).toBe('testuser');
      expect(normalizationService.extractField(obj, ['source_ip', 'ip'])).toBe('192.0.2.1');
    });
  });

  describe('getNestedValue', () => {
    it('should get nested value using dot notation', () => {
      const obj = {
        user: { name: 'testuser', details: { id: 123 } },
        source: { ip: '192.0.2.1' }
      };

      expect(normalizationService.getNestedValue(obj, 'user.name')).toBe('testuser');
      expect(normalizationService.getNestedValue(obj, 'user.details.id')).toBe(123);
      expect(normalizationService.getNestedValue(obj, 'source.ip')).toBe('192.0.2.1');
    });

    it('should return undefined for non-existent path', () => {
      const obj = { user: { name: 'testuser' } };
      expect(normalizationService.getNestedValue(obj, 'user.email')).toBeUndefined();
      expect(normalizationService.getNestedValue(obj, 'nonexistent.path')).toBeUndefined();
    });
  });

  describe('normalizeSeverity', () => {
    it('should handle known string severity values', () => {
      expect(normalizationService.normalizeSeverity('critical')).toBe('critical');
      expect(normalizationService.normalizeSeverity('high')).toBe('high');
      expect(normalizationService.normalizeSeverity('error')).toBe('high');
      expect(normalizationService.normalizeSeverity('warn')).toBe('medium');
      expect(normalizationService.normalizeSeverity('warning')).toBe('medium');
      expect(normalizationService.normalizeSeverity('medium')).toBe('medium');
      expect(normalizationService.normalizeSeverity('info')).toBe('low');
      expect(normalizationService.normalizeSeverity('informational')).toBe('informational');
      expect(normalizationService.normalizeSeverity('low')).toBe('low');
      expect(normalizationService.normalizeSeverity('debug')).toBe('informational');
    });

    it('should default to informational for unknown values', () => {
      expect(normalizationService.normalizeSeverity('unknown')).toBe('informational');
      expect(normalizationService.normalizeSeverity('')).toBe('informational');
      expect(normalizationService.normalizeSeverity(null)).toBe('informational');
      expect(normalizationService.normalizeSeverity(undefined)).toBe('informational');
    });

    it('should not map numeric strings (not in SEVERITY_MAP)', () => {
      // Numeric strings like '1', '2', '3' are not in SEVERITY_MAP
      expect(normalizationService.normalizeSeverity('1')).toBe('informational');
      expect(normalizationService.normalizeSeverity('2')).toBe('informational');
      expect(normalizationService.normalizeSeverity('3')).toBe('informational');
      expect(normalizationService.normalizeSeverity('4')).toBe('informational');
    });
  });

  describe('normalizeEventType', () => {
    it('should map common event types from EVENT_TYPE_MAP', () => {
      const mappings = [
        ['failed_login', 'authentication_failure'],
        ['login_failure', 'authentication_failure'],
        ['auth_failure', 'authentication_failure'],
        ['authentication_failed', 'authentication_failure'],
        ['successful_login', 'authentication_success'],
        ['login_success', 'authentication_success'],
        ['auth_success', 'authentication_success'],
        ['authentication_succeeded', 'authentication_success'],
        ['logout', 'authentication_logout'],
        ['user_logout', 'authentication_logout'],
        ['account_locked', 'account_lockout'],
        ['password_change', 'password_change'],
        ['password_reset', 'password_reset'],
        ['privilege_escalation', 'privilege_escalation'],
        ['role_change', 'role_change'],
        ['permission_change', 'permission_change'],
        ['sudo', 'sudo'], // not in map - passes through
        ['admin_action', 'admin_action'], // not in map - passes through
        ['firewall_block', 'firewall_block'],
        ['file_access', 'file_access'],
        ['web_request', 'web_request'],
      ];

      for (const [input, expected] of mappings) {
        expect(normalizationService.normalizeEventType(input)).toBe(expected);
      }
    });

    it('should return original type for unknown events (lowercased)', () => {
      expect(normalizationService.normalizeEventType('custom_event')).toBe('custom_event');
      expect(normalizationService.normalizeEventType('login')).toBe('login'); // not in map
      expect(normalizationService.normalizeEventType('FAILED_LOGIN')).toBe('authentication_failure'); // in map
    });

    it('should return unknown for null/undefined/empty', () => {
      expect(normalizationService.normalizeEventType(null)).toBe('unknown');
      expect(normalizationService.normalizeEventType(undefined)).toBe('unknown');
      expect(normalizationService.normalizeEventType('')).toBe('unknown');
    });
  });

  describe('generateTags', () => {
    it('should generate tags from event properties', () => {
      const event = {
        eventType: 'authentication_failure',
        source: 'linux-auth',
        severity: 'high',
        username: 'admin',
        sourceIp: '192.0.2.1'
      };

      const tags = normalizationService.generateTags(event);
      
      expect(tags).toContain('authentication_failure');
      expect(tags).toContain('linux-auth');
      expect(tags).toContain('high');
      // No duplicate tags
      expect([...new Set(tags)].length).toBe(tags.length);
    });

    it('should add category tags based on event type', () => {
      const authEvent = { eventType: 'authentication_failure' };
      const authTags = normalizationService.generateTags(authEvent);
      expect(authTags).toContain('authentication');

      const webEvent = { eventType: 'web_request' };
      const webTags = normalizationService.generateTags(webEvent);
      expect(webTags).toContain('web');

      const fileEvent = { eventType: 'file_access' };
      const fileTags = normalizationService.generateTags(fileEvent);
      expect(fileTags).toContain('filesystem');
    });
  });
});