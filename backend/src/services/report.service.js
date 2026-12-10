import { Event } from '../models/index.js';
import { Alert } from '../models/index.js';
import { Incident } from '../models/index.js';
import { Import } from '../models/index.js';
import { DetectionRule } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { User } from '../models/index.js';

class ReportService {
  // Generate dashboard summary
  static async getDashboardSummary(filters = {}) {
    const { startDate, endDate } = filters;
    const dateQuery = {};
    if (startDate || endDate) {
      if (startDate) dateQuery.$gte = new Date(startDate);
      if (endDate) dateQuery.$lte = new Date(endDate);
    }

    const eventQuery = Object.keys(dateQuery).length > 0 ? { timestamp: dateQuery } : {};
    const alertQuery = Object.keys(dateQuery).length > 0 ? { firstSeen: dateQuery } : {};
    const incidentQuery = Object.keys(dateQuery).length > 0 ? { createdAt: dateQuery } : {};

    const [
      totalEvents,
      totalAlerts,
      criticalAlerts,
      highAlerts,
      openIncidents,
      activeRules,
      alertsBySeverity,
      eventsByType,
      alertsOverTime,
      topRules,
      recentImports,
    ] = await Promise.all([
      Event.countDocuments(eventQuery),
      Alert.countDocuments(alertQuery),
      Alert.countDocuments({ ...alertQuery, severity: 'critical' }),
      Alert.countDocuments({ ...alertQuery, severity: 'high' }),
      Incident.countDocuments({ ...incidentQuery, status: { $in: ['new', 'under_investigation', 'contained'] } }),
      DetectionRule.countDocuments({ enabled: true }),
      Alert.aggregate([
        { $match: alertQuery },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Event.aggregate([
        { $match: eventQuery },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Alert.aggregate([
        { $match: alertQuery },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$firstSeen' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 30 },
      ]),
      Alert.aggregate([
        { $match: alertQuery },
        { $group: { _id: '$ruleId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'detectionrules', localField: '_id', foreignField: '_id', as: 'rule' } },
        { $unwind: '$rule' },
        { $project: { _id: 1, count: 1, name: '$rule.name', severity: '$rule.severity' } },
      ]),
      Import.find({ uploadedBy: { $exists: true } })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('filename sourceType totalRecords acceptedRecords rejectedRecords status createdAt')
        .lean(),
    ]);

    return {
      summary: {
        totalEvents,
        totalAlerts,
        criticalAlerts,
        highAlerts,
        openIncidents,
        activeRules,
      },
      alertsBySeverity: alertsBySeverity.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {}),
      eventsByType: eventsByType.map(item => ({ eventType: item._id, count: item.count })),
      alertsOverTime: alertsOverTime.map(item => ({ date: item._id, count: item.count })),
      topRules,
      recentImports,
    };
  }

  // Generate trends data
  static async getTrends(filters = {}) {
    const { startDate, endDate, interval = 'day', metric = 'events' } = filters;

    const dateQuery = {};
    if (startDate) dateQuery.$gte = new Date(startDate);
    if (endDate) dateQuery.$lte = new Date(endDate);

    let dateField, collection, matchQuery = {};

    switch (metric) {
      case 'events':
        collection = Event;
        dateField = 'timestamp';
        break;
      case 'alerts':
        collection = Alert;
        dateField = 'firstSeen';
        break;
      case 'incidents':
        collection = Incident;
        dateField = 'createdAt';
        break;
      case 'severity':
        collection = Alert;
        dateField = 'firstSeen';
        break;
      default:
        collection = Event;
        dateField = 'timestamp';
    }

    if (Object.keys(dateQuery).length > 0) {
      matchQuery[dateField] = dateQuery;
    }

    // Determine date format based on interval
    let dateFormat;
    switch (interval) {
      case 'hour':
        dateFormat = '%Y-%m-%d %H:00';
        break;
      case 'day':
        dateFormat = '%Y-%m-%d';
        break;
      case 'week':
        dateFormat = '%Y-W%U';
        break;
      case 'month':
        dateFormat = '%Y-%m';
        break;
      default:
        dateFormat = '%Y-%m-%d';
    }

    if (metric === 'severity') {
      const results = await collection.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: dateFormat, date: `$${dateField}` } },
              severity: '$severity',
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.date': 1 } },
      ]);

      // Pivot data
      const dates = [...new Set(results.map(r => r._id.date))].sort();
      const severities = [...new Set(results.map(r => r._id.severity))].sort();
      const series = severities.map(severity => ({
        name: severity,
        data: dates.map(date => {
          const found = results.find(r => r._id.date === date && r._id.severity === severity);
          return found ? found.count : 0;
        }),
      }));

      return { dates, series };
    }

    const results = await collection.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: `$${dateField}` } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return {
      dates: results.map(r => r._id),
      values: results.map(r => r.count),
    };
  }

  // Generate full report data
  static async generateReport(filters = {}) {
    const { startDate, endDate } = filters;

    const dateQuery = {};
    if (startDate) dateQuery.$gte = new Date(startDate);
    if (endDate) dateQuery.$lte = new Date(endDate);

    const eventQuery = Object.keys(dateQuery).length > 0 ? { timestamp: dateQuery } : {};
    const alertQuery = Object.keys(dateQuery).length > 0 ? { firstSeen: dateQuery } : {};
    const incidentQuery = Object.keys(dateQuery).length > 0 ? { createdAt: dateQuery } : {};

    const [
      summary,
      eventsByType,
      eventsBySource,
      eventsBySeverity,
      alertsBySeverity,
      alertsByStatus,
      alertsByRule,
      incidentsByStatus,
      incidentsBySeverity,
      topSources,
      topUsers,
      recentIncidents,
    ] = await Promise.all([
      this.getDashboardSummary(filters),
      Event.aggregate([
        { $match: eventQuery },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Event.aggregate([
        { $match: eventQuery },
        { $group: { _id: '$source', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Event.aggregate([
        { $match: eventQuery },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: alertQuery },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: alertQuery },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: alertQuery },
        { $group: { _id: '$ruleId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'detectionrules', localField: '_id', foreignField: '_id', as: 'rule' } },
        { $unwind: '$rule' },
        { $project: { _id: 1, count: 1, name: '$rule.name', severity: '$rule.severity' } },
      ]),
      Incident.aggregate([
        { $match: incidentQuery },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: incidentQuery },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Event.aggregate([
        { $match: eventQuery },
        { $group: { _id: '$sourceIp', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Event.aggregate([
        { $match: { ...eventQuery, username: { $exists: true, $ne: null } } },
        { $group: { _id: '$username', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Incident.find(incidentQuery)
        .populate('alertIds', 'title severity')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    return {
      generatedAt: new Date(),
      period: { startDate, endDate },
      summary: summary.summary,
      events: {
        byType: eventsByType.map(i => ({ type: i._id, count: i.count })),
        bySource: eventsBySource.map(i => ({ source: i._id, count: i.count })),
        bySeverity: eventsBySeverity.map(i => ({ severity: i._id, count: i.count })),
        topSources: topSources.map(i => ({ sourceIp: i._id, count: i.count })),
        topUsers: topUsers.map(i => ({ username: i._id, count: i.count })),
      },
      alerts: {
        bySeverity: alertsBySeverity.map(i => ({ severity: i._id, count: i.count })),
        byStatus: alertsByStatus.map(i => ({ status: i._id, count: i.count })),
        topRules: alertsByRule,
      },
      incidents: {
        byStatus: incidentsByStatus.map(i => ({ status: i._id, count: i.count })),
        bySeverity: incidentsBySeverity.map(i => ({ severity: i._id, count: i.count })),
        recent: recentIncidents,
      },
    };
  }

  // Escape untrusted values before interpolating them into the HTML report.
  // Event fields such as username/sourceIp/source come from uploaded log
  // files, so without this an imported log can inject script into the report.
  static escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Generate HTML report
  static generateHtmlReport(reportData) {
    const { generatedAt, period, summary, events, alerts, incidents } = reportData;
    const e = (v) => this.escapeHtml(v);
    // Severity/status feed CSS class names, so restrict them to a safe charset.
    const cls = (v) => String(v ?? '').replace(/[^a-zA-Z0-9_-]/g, '');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CyberSentinel Security Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 1200px; margin: 0 auto; padding: 20px; }
    .header { border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
    .header h1 { color: #2c3e50; margin: 0; }
    .header .meta { color: #666; margin-top: 10px; }
    .section { margin-bottom: 40px; }
    .section h2 { color: #2c3e50; border-bottom: 1px solid #eee; padding-bottom: 10px; }
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
    .summary-card { background: #f8f9fa; border-radius: 8px; padding: 20px; text-align: center; }
    .summary-card .value { font-size: 2em; font-weight: bold; color: #2c3e50; }
    .summary-card .label { color: #666; margin-top: 5px; }
    .critical { color: #e74c3c; }
    .high { color: #e67e22; }
    .medium { color: #f39c12; }
    .low { color: #3498db; }
    .informational { color: #95a5a6; }
    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
    th { background: #f8f9fa; font-weight: 600; }
    tr:hover { background: #f8f9fa; }
    .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 0.85em; font-weight: 500; }
    .badge-critical { background: #fadbd8; color: #c0392b; }
    .badge-high { background: #fadbd8; color: #d35400; }
    .badge-medium { background: #fef9e7; color: #b7950b; }
    .badge-low { background: #d6eaf8; color: #2980b9; }
    .badge-informational { background: #eaeded; color: #7f8c8d; }
    .badge-new { background: #d6eaf8; color: #2980b9; }
    .badge-acknowledged { background: #fef9e7; color: #b7950b; }
    .badge-investigating { background: #fadbd8; color: #d35400; }
    .badge-resolved { background: #d5f5e3; color: #27ae60; }
    .badge-false_positive { background: #eaeded; color: #7f8c8d; }
    .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #eee; color: #999; text-align: center; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <h1>CyberSentinel Security Report</h1>
    <div class="meta">
      Generated: ${new Date(generatedAt).toLocaleString()}<br>
      Period: ${period.startDate ? new Date(period.startDate).toLocaleDateString() : 'All time'} - ${period.endDate ? new Date(period.endDate).toLocaleDateString() : 'Present'}
    </div>
  </div>

  <div class="section">
    <h2>Executive Summary</h2>
    <div class="summary-grid">
      <div class="summary-card">
        <div class="value">${summary.totalEvents.toLocaleString()}</div>
        <div class="label">Total Events</div>
      </div>
      <div class="summary-card">
        <div class="value">${summary.totalAlerts.toLocaleString()}</div>
        <div class="label">Total Alerts</div>
      </div>
      <div class="summary-card">
        <div class="value critical">${summary.criticalAlerts.toLocaleString()}</div>
        <div class="label">Critical Alerts</div>
      </div>
      <div class="summary-card">
        <div class="value high">${summary.highAlerts.toLocaleString()}</div>
        <div class="label">High Alerts</div>
      </div>
      <div class="summary-card">
        <div class="value">${summary.openIncidents.toLocaleString()}</div>
        <div class="label">Open Incidents</div>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>Events Analysis</h2>
    <h3>By Event Type</h3>
    <table>
      <thead><tr><th>Event Type</th><th>Count</th></tr></thead>
      <tbody>
        ${events.byType.map(item => `<tr><td>${e(item.type)}</td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>By Source</h3>
    <table>
      <thead><tr><th>Source</th><th>Count</th></tr></thead>
      <tbody>
        ${events.bySource.map(item => `<tr><td>${e(item.source)}</td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>By Severity</h3>
    <table>
      <thead><tr><th>Severity</th><th>Count</th></tr></thead>
      <tbody>
        ${events.bySeverity.map(item => `<tr><td><span class="badge badge-${cls(item.severity)}">${e(item.severity)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>Top Source IPs</h3>
    <table>
      <thead><tr><th>Source IP</th><th>Event Count</th></tr></thead>
      <tbody>
        ${events.topSources.map(item => `<tr><td>${e(item.sourceIp) || 'N/A'}</td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>Top Users</h3>
    <table>
      <thead><tr><th>Username</th><th>Event Count</th></tr></thead>
      <tbody>
        ${events.topUsers.map(item => `<tr><td>${e(item.username)}</td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>Alerts Analysis</h2>
    <h3>By Severity</h3>
    <table>
      <thead><tr><th>Severity</th><th>Count</th></tr></thead>
      <tbody>
        ${alerts.bySeverity.map(item => `<tr><td><span class="badge badge-${cls(item.severity)}">${e(item.severity)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>By Status</h3>
    <table>
      <thead><tr><th>Status</th><th>Count</th></tr></thead>
      <tbody>
        ${alerts.byStatus.map(item => `<tr><td><span class="badge badge-${cls(item.status)}">${e(item.status)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>Top Triggered Rules</h3>
    <table>
      <thead><tr><th>Rule</th><th>Severity</th><th>Alerts</th></tr></thead>
      <tbody>
        ${alerts.topRules.map(item => `<tr><td>${e(item.name)}</td><td><span class="badge badge-${cls(item.severity)}">${e(item.severity)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>Incidents Analysis</h2>
    <h3>By Status</h3>
    <table>
      <thead><tr><th>Status</th><th>Count</th></tr></thead>
      <tbody>
        ${incidents.byStatus.map(item => `<tr><td><span class="badge badge-${cls(item.status)}">${e(item.status)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>By Severity</h3>
    <table>
      <thead><tr><th>Severity</th><th>Count</th></tr></thead>
      <tbody>
        ${incidents.bySeverity.map(item => `<tr><td><span class="badge badge-${cls(item.severity)}">${e(item.severity)}</span></td><td>${item.count.toLocaleString()}</td></tr>`).join('')}
      </tbody>
    </table>

    <h3>Recent Incidents</h3>
    <table>
      <thead><tr><th>Title</th><th>Severity</th><th>Status</th><th>Created</th><th>Alerts</th></tr></thead>
      <tbody>
        ${incidents.recent.map(item => `
          <tr>
            <td>${e(item.title)}</td>
            <td><span class="badge badge-${cls(item.severity)}">${e(item.severity)}</span></td>
            <td><span class="badge badge-${cls(item.status)}">${e(item.status)}</span></td>
            <td>${new Date(item.createdAt).toLocaleDateString()}</td>
            <td>${item.alertIds?.length || 0}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>

  <div class="footer">
    <p>Generated by CyberSentinel Security Monitoring Platform</p>
    <p>This report contains automated analysis and should be reviewed by a qualified security analyst.</p>
  </div>
</body>
</html>`;
  }
}

export const reportService = ReportService;