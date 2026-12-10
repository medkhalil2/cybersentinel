import { describe, it, expect, beforeEach, vi } from 'vitest';
import { detectionService } from '../services/detection.service.js';

describe('DetectionService', () => {
  describe('detectRepeatedFailures', () => {
    it('should detect repeated authentication failures within time window', () => {
      const rule = {
        conditions: { threshold: 3, windowMinutes: 10 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '4', timestamp: new Date(baseTime + 180000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '5', timestamp: new Date(baseTime + 900000), username: 'user2', eventType: 'authentication_failure' },
      ];

      const matched = detectionService.detectRepeatedFailures(rule, events);
      
      expect(matched.length).toBe(4);
      expect(matched.every(e => e.username === 'user1')).toBe(true);
    });

    it('should not detect when threshold not met', () => {
      const rule = {
        conditions: { threshold: 5, windowMinutes: 10 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), username: 'user1', eventType: 'authentication_failure' },
      ];

      const matched = detectionService.detectRepeatedFailures(rule, events);
      
      expect(matched.length).toBe(0);
    });

    it('should group by sourceIp when username missing', () => {
      const rule = {
        conditions: { threshold: 3, windowMinutes: 10 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = [
        { _id: '1', timestamp: new Date(baseTime), sourceIp: '192.0.2.1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), sourceIp: '192.0.2.1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), sourceIp: '192.0.2.1', eventType: 'authentication_failure' },
      ];

      const matched = detectionService.detectRepeatedFailures(rule, events);
      
      expect(matched.length).toBe(3);
      expect(matched.every(e => e.sourceIp === '192.0.2.1')).toBe(true);
    });

    it('should use default threshold and window when not specified', () => {
      const rule = { conditions: {} };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = Array.from({ length: 5 }, (_, i) => ({
        _id: String(i + 1),
        timestamp: new Date(baseTime + i * 60000),
        username: 'user1',
        eventType: 'authentication_failure'
      }));

      const matched = detectionService.detectRepeatedFailures(rule, events);
      
      expect(matched.length).toBe(5);
    });
  });

  describe('detectSuccessAfterFailures', () => {
    it('should detect successful login after repeated failures', async () => {
      const rule = {
        conditions: { threshold: 3, windowMinutes: 15 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '4', timestamp: new Date(baseTime + 180000), username: 'user1', eventType: 'authentication_success' },
      ];

      const matched = await detectionService.detectSuccessAfterFailures(rule, events);
      
      expect(matched.length).toBe(4);
      expect(matched.some(e => e.eventType === 'authentication_success')).toBe(true);
      expect(matched.filter(e => e.eventType === 'authentication_failure').length).toBe(3);
    });

    it('should not detect when success outside window', async () => {
      const rule = {
        conditions: { threshold: 3, windowMinutes: 5 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '4', timestamp: new Date(baseTime + 600000), username: 'user1', eventType: 'authentication_success' },
      ];

      const matched = await detectionService.detectSuccessAfterFailures(rule, events);
      
      expect(matched.length).toBe(0);
    });

    it('should return empty when no failures or no successes', async () => {
      const rule = { conditions: { threshold: 3, windowMinutes: 15 } };
      
      const events1 = [
        { _id: '1', timestamp: new Date(), username: 'user1', eventType: 'authentication_success' },
      ];
      const events2 = [
        { _id: '1', timestamp: new Date(), username: 'user1', eventType: 'authentication_failure' },
      ];

      const matched1 = await detectionService.detectSuccessAfterFailures(rule, events1);
      const matched2 = await detectionService.detectSuccessAfterFailures(rule, events2);
      
      expect(matched1.length).toBe(0);
      expect(matched2.length).toBe(0);
    });
  });

  describe('detectUnusualLoginTime', () => {
    it('should detect logins outside business hours', () => {
      const rule = {
        conditions: { timeRange: { start: '08:00', end: '18:00', timezone: 'UTC' } }
      };
      
      const events = [
        { _id: '1', timestamp: '2026-01-15T07:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
        { _id: '2', timestamp: '2026-01-15T12:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
        { _id: '3', timestamp: '2026-01-15T20:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
        { _id: '4', timestamp: '2026-01-15T02:00:00.000Z', eventType: 'authentication_success', username: 'user2' },
      ];

      const matched = detectionService.detectUnusualLoginTime(rule, events);
      
      expect(matched.length).toBe(3);
      expect(matched.map(e => e._id).sort()).toEqual(['1', '3', '4']);
    });

    it('should handle time ranges that cross midnight', () => {
      // 22:00 to 06:00 is a night shift: 22:00-05:59 is normal, the rest unusual
      const rule = {
        conditions: { timeRange: { start: '22:00', end: '06:00', timezone: 'UTC' } }
      };

      const events = [
        { _id: '1', timestamp: '2026-01-15T23:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
        { _id: '2', timestamp: '2026-01-15T12:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
        { _id: '3', timestamp: '2026-01-15T02:00:00.000Z', eventType: 'authentication_success', username: 'user1' },
      ];

      const matched = detectionService.detectUnusualLoginTime(rule, events);

      expect(matched.map(e => e._id)).toEqual(['2']);
    });

    it('should evaluate business hours in the rule timezone, not UTC', () => {
      const rule = {
        conditions: { timeRange: { start: '08:00', end: '18:00', timezone: 'Europe/Berlin' } }
      };

      const events = [
        // 07:30 UTC = 08:30 in Berlin (winter, UTC+1): normal
        { _id: '1', timestamp: '2026-01-15T07:30:00.000Z', eventType: 'authentication_success', username: 'user1' },
        // 17:30 UTC = 18:30 in Berlin: unusual
        { _id: '2', timestamp: '2026-01-15T17:30:00.000Z', eventType: 'authentication_success', username: 'user1' },
      ];

      const matched = detectionService.detectUnusualLoginTime(rule, events);

      expect(matched.map(e => e._id)).toEqual(['2']);
    });
  });

  describe('sliding window detection at scale', () => {
    it('finds repeated failures in a large single-source batch without stalling', () => {
      const base = Date.parse('2026-01-15T10:00:00.000Z');
      const events = Array.from({ length: 10000 }, (_, i) => ({
        _id: String(i),
        timestamp: new Date(base + i * 1000).toISOString(),
        eventType: 'authentication_failure',
        sourceIp: '10.0.0.1',
      }));
      const rule = { conditions: { threshold: 5, windowMinutes: 10 } };

      const started = Date.now();
      const matched = detectionService.detectRepeatedFailures(rule, events);

      // The first window holds every event within 10 minutes of the first one
      expect(matched).toHaveLength(601);
      expect(Date.now() - started).toBeLessThan(1000);
    });

    it('works on events without _id (rule test with sample data)', () => {
      const events = Array.from({ length: 5 }, (_, i) => ({
        timestamp: new Date(Date.UTC(2026, 0, 15, 10, i)).toISOString(),
        eventType: 'authentication_failure',
        username: 'user1',
      }));

      const matched = detectionService.detectRepeatedFailures({ conditions: { threshold: 5, windowMinutes: 10 } }, events);

      expect(matched).toHaveLength(5);
    });
  });

  describe('detectDisabledAccountActivity', () => {
    it('should detect disabled account indicators in message (async)', async () => {
      const rule = {
        conditions: { disabledIndicators: ['disabled', 'locked', 'deactivated'] }
      };
      
      const events = [
        { _id: '1', message: 'Account disabled for user john', username: 'john' },
        { _id: '2', message: 'Account locked due to failed attempts', username: 'jane' },
        { _id: '3', message: 'Normal login successful', username: 'bob' },
        { _id: '4', message: 'Account deactivated by admin', username: 'alice' },
      ];

      const matched = await detectionService.detectDisabledAccountActivity(rule, events);
      
      expect(matched.length).toBe(3);
      expect(matched.map(e => e._id).sort()).toEqual(['1', '2', '4']);
    });

    it('should detect disabled status in rawEvent (async)', async () => {
      const rule = {
        conditions: { disabledIndicators: ['disabled', 'locked'] }
      };
      
      const events = [
        { _id: '1', message: 'Login attempt', rawEvent: { account_status: 'disabled' }, username: 'john' },
        { _id: '2', message: 'Login attempt', rawEvent: { account_status: 'active' }, username: 'jane' },
      ];

      const matched = await detectionService.detectDisabledAccountActivity(rule, events);
      
      expect(matched.length).toBe(1);
      expect(matched[0]._id).toBe('1');
    });

    it('should be case insensitive (async)', async () => {
      const rule = {
        conditions: { disabledIndicators: ['disabled'] }
      };
      
      const events = [
        { _id: '1', message: 'Account DISABLED', username: 'john' },
        { _id: '2', message: 'Account Disabled', username: 'jane' },
        { _id: '3', message: 'Account disabled', username: 'bob' },
      ];

      const matched = await detectionService.detectDisabledAccountActivity(rule, events);
      
      expect(matched.length).toBe(3);
    });
  });

  describe('detectUnusualVolume', () => {
    it('should detect unusual event volume from source', () => {
      const rule = {
        conditions: { threshold: 5, windowMinutes: 5 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = Array.from({ length: 6 }, (_, i) => ({
        _id: String(i + 1),
        timestamp: new Date(baseTime + i * 30000),
        source: 'source1',
        eventType: 'authentication_failure'
      }));
      
      events.push(
        { _id: '7', timestamp: new Date(baseTime), source: 'source2', eventType: 'authentication_failure' },
        { _id: '8', timestamp: new Date(baseTime + 60000), source: 'source2', eventType: 'authentication_failure' }
      );

      const matched = detectionService.detectUnusualVolume(rule, events);
      
      expect(matched.length).toBe(6);
      expect(matched.every(e => e.source === 'source1')).toBe(true);
    });

    it('should not detect when threshold not met', () => {
      const rule = {
        conditions: { threshold: 10, windowMinutes: 5 }
      };
      
      const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();
      const events = Array.from({ length: 5 }, (_, i) => ({
        _id: String(i + 1),
        timestamp: new Date(baseTime + i * 30000),
        source: 'source1',
        eventType: 'authentication_failure'
      }));

      const matched = detectionService.detectUnusualVolume(rule, events);
      
      expect(matched.length).toBe(0);
    });
  });

  describe('detectPrivilegedChange', () => {
    it('should detect privilege-related events', () => {
      const rule = { conditions: {} };
      
      const events = [
        { _id: '1', eventType: 'privilege_escalation', username: 'user1', message: 'Privilege granted' },
        { _id: '2', eventType: 'role_change', username: 'user2', message: 'Role changed' },
        { _id: '3', eventType: 'admin_action', username: 'admin', message: 'Admin action' },
        { _id: '4', eventType: 'normal_login', username: 'user3', message: 'Normal login' },
        { _id: '5', username: 'administrator', message: 'Regular activity' },
        { _id: '6', username: 'root', message: 'System task' },
      ];

      const matched = detectionService.detectPrivilegedChange(rule, events);
      
      expect(matched.length).toBe(5);
      expect(matched.map(e => e._id).sort()).toEqual(['1', '2', '3', '5', '6']);
    });
  });

  describe('evaluateGenericRule', () => {
    it('should filter by field and value when conditions specified', () => {
      const rule = { 
        conditions: { field: 'eventType', value: 'authentication_failure' } 
      };
      
      const events = [
        { _id: '1', eventType: 'authentication_failure', username: 'user1' },
        { _id: '2', eventType: 'authentication_success', username: 'user2' },
        { _id: '3', eventType: 'authentication_failure', username: 'user3' },
      ];

      const matched = detectionService.evaluateGenericRule(rule, events);
      
      expect(matched.length).toBe(2);
      expect(matched.every(e => e.eventType === 'authentication_failure')).toBe(true);
    });

    it('should return all events when no field/value conditions', () => {
      const rule = { 
        conditions: {} 
      };
      
      const events = [
        { _id: '1', eventType: 'test', username: 'user1' },
        { _id: '2', eventType: 'test2', username: 'user2' },
      ];

      const matched = detectionService.evaluateGenericRule(rule, events);

      expect(matched.length).toBe(2);
    });
  });

  // Regression: evaluateRule used to pre-filter events down to the rule's own
  // eventType, which left the success-after-failures rule with no failure
  // events to correlate against, so it could never fire in production.
  describe('evaluateRule routing', () => {
    const baseTime = new Date('2026-01-15T08:00:00.000Z').getTime();

    it('fires success-after-failures on a mixed event batch', async () => {
      const rule = {
        detector: 'success_after_failures',
        eventType: 'authentication_success',
        conditions: { threshold: 3, windowMinutes: 15 },
      };

      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '3', timestamp: new Date(baseTime + 120000), username: 'user1', eventType: 'authentication_failure' },
        { _id: '4', timestamp: new Date(baseTime + 180000), username: 'user1', eventType: 'authentication_success' },
      ];

      const matched = await detectionService.evaluateRule(rule, events);

      expect(matched.length).toBe(4);
      expect(matched.some(e => e.eventType === 'authentication_success')).toBe(true);
      expect(matched.filter(e => e.eventType === 'authentication_failure').length).toBe(3);
    });

    it('does not fire when the failure threshold is not met', async () => {
      const rule = {
        detector: 'success_after_failures',
        eventType: 'authentication_success',
        conditions: { threshold: 3, windowMinutes: 15 },
      };

      const events = [
        { _id: '1', timestamp: new Date(baseTime), username: 'user1', eventType: 'authentication_failure' },
        { _id: '2', timestamp: new Date(baseTime + 60000), username: 'user1', eventType: 'authentication_success' },
      ];

      const matched = await detectionService.evaluateRule(rule, events);

      expect(matched.length).toBe(0);
    });
  });
});