import { aiService } from './ai.service.js';
import { settingsService } from './settings.service.js';
import { Alert } from '../models/index.js';
import { Event } from '../models/index.js';
import { Incident } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { escapeRegExp } from '../utils/regex.js';

class AlertService {
  // Get alert by ID with populated events
  static async getAlertById(id) {
    const alert = await Alert.findById(id)
      .populate('ruleId', 'name description severity conditions')
      .populate('eventIds', 'timestamp source eventType severity username sourceIp hostname message rawEvent tags')
      .populate('assignedTo', 'name email')
      .lean();

    if (!alert) {
      throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    }

    return alert;
  }

  // List alerts with pagination and filters
  static async listAlerts(filters = {}) {
    const {
      page = 1,
      limit = 20,
      status,
      severity,
      ruleId,
      assignedTo,
      startDate,
      endDate,
      search,
      sortBy = 'firstSeen',
      sortOrder = 'desc',
    } = filters;

    const query = {};

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (ruleId) query.ruleId = ruleId;
    if (assignedTo) query.assignedTo = assignedTo;
    if (startDate || endDate) {
      query.firstSeen = {};
      if (startDate) query.firstSeen.$gte = new Date(startDate);
      if (endDate) query.firstSeen.$lte = new Date(endDate);
    }
    if (search) {
      const pattern = { $regex: escapeRegExp(search), $options: 'i' };
      query.$or = [{ title: pattern }, { description: pattern }];
    }

    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [alerts, total] = await Promise.all([
      Alert.find(query)
        .populate('ruleId', 'name severity')
        .populate('assignedTo', 'name email')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Alert.countDocuments(query),
    ]);

    return {
      data: alerts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Update alert
  static async updateAlert(id, data, userId, req) {
    const alert = await Alert.findById(id);
    if (!alert) {
      throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    }

    const oldStatus = alert.status;
    const oldAssignedTo = alert.assignedTo?.toString();

    if (data.status) alert.status = data.status;
    if (data.assignedTo !== undefined) {
      alert.assignedTo = data.assignedTo || null;
    }
    if (data.severity) alert.severity = data.severity;

    await alert.save();

    // Log status change
    if (data.status && data.status !== oldStatus) {
      await this.logAudit('ALERT_STATUS_CHANGED', userId, {
        alertId: alert._id,
        oldStatus,
        newStatus: data.status,
      }, req);
    }

    // Log assignment change
    if (data.assignedTo !== undefined && data.assignedTo !== oldAssignedTo) {
      await this.logAudit('ALERT_ASSIGNED', userId, {
        alertId: alert._id,
        oldAssignedTo,
        newAssignedTo: data.assignedTo,
      }, req);
    }

    return this.getAlertById(id);
  }

  // Add note to alert
  static async addNote(alertId, content, userId, req) {
    const alert = await Alert.findById(alertId);
    if (!alert) {
      throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    }

    alert.notes.push({
      author: userId,
      content,
    });

    await alert.save();

    await this.logAudit('ALERT_NOTE_ADDED', userId, {
      alertId: alert._id,
      noteLength: content.length,
    }, req);

    return this.getAlertById(alertId);
  }

  // Get alert statistics
  static async getStats(filters = {}) {
    const { startDate, endDate } = filters;
    const query = {};

    if (startDate || endDate) {
      query.firstSeen = {};
      if (startDate) query.firstSeen.$gte = new Date(startDate);
      if (endDate) query.firstSeen.$lte = new Date(endDate);
    }

    const [total, byStatus, bySeverity, byRule] = await Promise.all([
      Alert.countDocuments(query),
      Alert.aggregate([
        { $match: query },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: query },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: query },
        { $group: { _id: '$ruleId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'detectionrules', localField: '_id', foreignField: '_id', as: 'rule' } },
        { $unwind: '$rule' },
        { $project: { _id: 1, count: 1, name: '$rule.name' } },
      ]),
    ]);

    return {
      total,
      byStatus: byStatus.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {}),
      bySeverity: bySeverity.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {}),
      topRules: byRule,
    };
  }

  // Generate AI explanation for alert
  static async generateExplanation(alertId, userId, req) {
    const alert = await this.getAlertById(alertId);
    
    // Real model output when an AI provider is configured; otherwise the
    // deterministic template. `source` lets the UI label which one it is.
    const { ai } = await settingsService.get();
    const source = ai.configured ? 'ai' : 'template';
    const explanation = ai.configured
      ? await aiService.explainAlert(alert, alert.eventIds, userId, req)
      : this.generateTemplateExplanation(alert);

    // Save explanation
    await Alert.findByIdAndUpdate(alertId, {
      aiExplanation: explanation,
      aiGeneratedAt: new Date(),
    });

    await this.logAudit('ALERT_AI_EXPLANATION', userId, {
      alertId,
      source,
    }, req);

    return { explanation, source };
  }

  // Template-based explanation (fallback when AI unavailable)
  static generateTemplateExplanation(alert) {
    const rule = alert.ruleId;
    const events = alert.eventIds;
    const eventCount = events.length;
    
    let explanation = `**Alert: ${alert.title}**\n\n`;
    explanation += `**Rule:** ${rule?.name || 'Unknown'}\n`;
    explanation += `**Severity:** ${alert.severity}\n`;
    explanation += `**Events matched:** ${eventCount}\n\n`;

    if (rule?.name?.includes('Repeated Authentication Failures')) {
      explanation += `This alert was triggered because ${eventCount} authentication failure events were detected `;
      explanation += `within the configured time window (${rule.conditions?.windowMinutes || 'N/A'} minutes) `;
      explanation += `exceeding the threshold of ${rule.conditions?.threshold || 'N/A'}.\n\n`;
      explanation += `**Investigation guidance:**\n`;
      explanation += `- Verify if the affected account(s) belong to legitimate users\n`;
      explanation += `- Check if the source IPs are known or suspicious\n`;
      explanation += `- Review if any successful logins followed these failures\n`;
      explanation += `- Consider temporary account lockout if attack is confirmed\n`;
    } else if (rule?.name?.includes('Successful Login After')) {
      explanation += `This alert indicates a successful login occurred after multiple failed attempts `;
      explanation += `for the same account or source IP. This pattern may indicate a successful `;
      explanation += `credential guessing or password spraying attack.\n\n`;
      explanation += `**Investigation guidance:**\n`;
      explanation += `- Verify the successful login was expected by the account owner\n`;
      explanation += `- Check for subsequent suspicious activity from this account\n`;
      explanation += `- Review session activity after the login\n`;
    } else if (rule?.name?.includes('Unusual Login Time')) {
      explanation += `This alert was triggered by authentication activity outside normal business hours `;
      explanation += `(${rule.conditions?.timeRange?.start || 'N/A'} - ${rule.conditions?.timeRange?.end || 'N/A'}).\n\n`;
      explanation += `**Investigation guidance:**\n`;
      explanation += `- Confirm if the user typically works during these hours\n`;
      explanation += `- Check for VPN or remote access patterns\n`;
      explanation += `- Verify with the user if the activity was legitimate\n`;
    } else {
      explanation += `This alert was generated by the detection rule "${rule?.name || 'Unknown'}" `;
      explanation += `based on ${eventCount} matching event(s).\n\n`;
      explanation += `**Investigation guidance:**\n`;
      explanation += `- Review the associated events for context\n`;
      explanation += `- Check if the pattern matches known attack techniques\n`;
      explanation += `- Correlate with other alerts or threat intelligence\n`;
    }

    if (events.length > 0) {
      explanation += `\n**Sample events:**\n`;
      events.slice(0, 3).forEach((event, i) => {
        explanation += `${i + 1}. ${event.timestamp} - ${event.username || 'N/A'} `;
        explanation += `from ${event.sourceIp || 'N/A'} - ${event.message.substring(0, 100)}\n`;
      });
    }

    return explanation;
  }

  // Create incident from alert
  static async createIncident(alertId, incidentData, userId, req) {
    // getAlertById returns a lean object (no .save()), so load a real
    // document for the status update below.
    const alert = await Alert.findById(alertId);
    if (!alert) {
      throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    }

    const incident = await Incident.create({
      title: incidentData.title,
      description: incidentData.description,
      severity: incidentData.severity || alert.severity,
      status: 'new',
      alertIds: [alert._id],
      assignedTo: userId,
      timeline: [{
        action: 'created',
        performedBy: userId,
        details: `Incident created from alert: ${alert.title}`,
      }],
    });

    // Update alert status
    const oldStatus = alert.status;
    alert.status = 'investigating';
    await alert.save();

    await this.logAudit('ALERT_STATUS_CHANGED', userId, {
      alertId: alert._id,
      oldStatus,
      newStatus: 'investigating',
    }, req);

    await this.logAudit('INCIDENT_CREATED', userId, {
      incidentId: incident._id,
      alertId: alert._id,
    }, req);

    return incident;
  }

  // Audit logging
  static async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'alert',
        resourceId: metadata.alertId,
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const alertService = AlertService;