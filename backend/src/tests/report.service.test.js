import { describe, it, expect } from 'vitest';
import { reportService } from '../services/report.service.js';

// Regression: report values were interpolated into the HTML template raw.
// Event fields such as username/sourceIp/source come straight from uploaded
// log files, so an imported log could inject script into the rendered report.
describe('ReportService.generateHtmlReport', () => {
  const PAYLOAD = '<script>alert(1)</script>';

  function reportWith(payload) {
    return {
      generatedAt: new Date('2026-01-15T08:00:00.000Z'),
      period: {},
      summary: {
        totalEvents: 1,
        totalAlerts: 1,
        criticalAlerts: 0,
        highAlerts: 0,
        openIncidents: 0,
      },
      events: {
        byType: [{ type: payload, count: 1 }],
        bySource: [{ source: payload, count: 1 }],
        bySeverity: [{ severity: 'high', count: 1 }],
        topSources: [{ sourceIp: payload, count: 1 }],
        topUsers: [{ username: payload, count: 1 }],
      },
      alerts: {
        bySeverity: [],
        byStatus: [],
        topRules: [{ name: payload, severity: 'high', count: 1 }],
      },
      incidents: {
        byStatus: [],
        bySeverity: [],
        recent: [{
          title: payload,
          severity: 'high',
          status: 'new',
          createdAt: new Date('2026-01-15T08:00:00.000Z'),
          alertIds: [],
        }],
      },
    };
  }

  it('escapes untrusted values instead of emitting raw markup', () => {
    const html = reportService.generateHtmlReport(reportWith(PAYLOAD));

    expect(html).not.toContain(PAYLOAD);
    expect(html).not.toContain('<script>alert');
    // One escaped copy for each of the six injection points.
    expect(html.match(/&lt;script&gt;/g)).toHaveLength(6);
  });

  it('escapes quotes and ampersands', () => {
    const html = reportService.generateHtmlReport(reportWith('a"b&c\'d'));

    expect(html).toContain('a&quot;b&amp;c&#39;d');
  });

  it('strips unsafe characters from values used as CSS class names', () => {
    const data = reportWith('x');
    data.events.bySeverity = [{ severity: 'high" onload="alert(1)', count: 1 }];

    const html = reportService.generateHtmlReport(data);

    expect(html).toContain('badge badge-highonloadalert1');
    expect(html).not.toContain('onload="alert(1)"');
  });

  it('still renders the real report content', () => {
    const html = reportService.generateHtmlReport(reportWith('admin'));

    expect(html).toContain('CyberSentinel Security Report');
    expect(html).toContain('admin');
  });
});
