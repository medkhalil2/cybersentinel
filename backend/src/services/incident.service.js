import { aiService } from './ai.service.js';
import { settingsService } from './settings.service.js';
import { Incident } from '../models/index.js';
import { Alert } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { escapeRegExp } from '../utils/regex.js';

class IncidentService {
  // Get incident by ID with populated data
  static async getIncidentById(id) {
    const incident = await Incident.findById(id)
      .populate('alertIds', 'title severity status firstSeen lastSeen ruleId')
      .populate('assignedTo', 'name email')
      .lean();

    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    return incident;
  }

  // List incidents with pagination and filters
  static async listIncidents(filters = {}) {
    const {
      page = 1,
      limit = 20,
      status,
      severity,
      assignedTo,
      startDate,
      endDate,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = filters;

    const query = {};

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (assignedTo) query.assignedTo = assignedTo;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }
    if (search) {
      const pattern = { $regex: escapeRegExp(search), $options: 'i' };
      query.$or = [{ title: pattern }, { description: pattern }];
    }

    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [incidents, total] = await Promise.all([
      Incident.find(query)
        .populate('assignedTo', 'name email')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Incident.countDocuments(query),
    ]);

    return {
      data: incidents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Create incident
  static async createIncident(data, userId, req) {
    const incident = await Incident.create({
      ...data,
      assignedTo: data.assignedTo || userId,
      timeline: [{
        action: 'created',
        performedBy: userId,
        details: data.description || 'Incident created',
      }],
    });

    await this.logAudit('INCIDENT_CREATED', userId, {
      incidentId: incident._id,
      title: incident.title,
      severity: incident.severity,
    }, req);

    return this.getIncidentById(incident._id);
  }

  // Update incident
  static async updateIncident(id, data, userId, req) {
    const incident = await Incident.findById(id);
    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    const oldStatus = incident.status;
    const oldAssignedTo = incident.assignedTo?.toString();

    if (data.title) incident.title = data.title;
    if (data.description) incident.description = data.description;
    if (data.severity) incident.severity = data.severity;
    if (data.status) incident.status = data.status;
    if (data.assignedTo !== undefined) {
      incident.assignedTo = data.assignedTo || null;
    }
    if (data.resolutionSummary) incident.resolutionSummary = data.resolutionSummary;

    // closedAt tracks the latest resolution: set on resolve, cleared on reopen
    if (data.status === 'resolved' && oldStatus !== 'resolved') {
      incident.closedAt = new Date();
    } else if (data.status && data.status !== 'resolved' && oldStatus === 'resolved') {
      incident.closedAt = undefined;
    }

    await incident.save();

    // Log status change
    if (data.status && data.status !== oldStatus) {
      incident.timeline.push({
        action: 'status_changed',
        performedBy: userId,
        details: `Status changed from ${oldStatus} to ${data.status}`,
        metadata: { oldStatus, newStatus: data.status },
      });
      await incident.save();

      await this.logAudit('INCIDENT_STATUS_CHANGED', userId, {
        incidentId: incident._id,
        oldStatus,
        newStatus: data.status,
      }, req);
    }

    // Log assignment change
    if (data.assignedTo !== undefined && data.assignedTo !== oldAssignedTo) {
      incident.timeline.push({
        action: 'reassigned',
        performedBy: userId,
        details: `Assigned to ${data.assignedTo || 'unassigned'}`,
        metadata: { oldAssignedTo, newAssignedTo: data.assignedTo },
      });
      await incident.save();

      await this.logAudit('INCIDENT_ASSIGNED', userId, {
        incidentId: incident._id,
        oldAssignedTo,
        newAssignedTo: data.assignedTo,
      }, req);
    }

    return this.getIncidentById(id);
  }

  // Add note to incident
  static async addNote(incidentId, content, userId, req) {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    incident.timeline.push({
      action: 'note_added',
      performedBy: userId,
      details: content,
    });

    await incident.save();

    await this.logAudit('INCIDENT_NOTE_ADDED', userId, {
      incidentId,
      noteLength: content.length,
    }, req);

    return this.getIncidentById(incidentId);
  }

  // Add alert to incident
  static async addAlert(incidentId, alertIds, userId, req) {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    // Verify alerts exist. Dedupe first: a repeated id would never match the
    // number of documents found and the request would fail as "not found".
    const uniqueIds = [...new Set(alertIds)];
    const alerts = await Alert.find({ _id: { $in: uniqueIds } });
    if (alerts.length !== uniqueIds.length) {
      throw new AppError('One or more alerts not found', 404, 'ALERT_NOT_FOUND');
    }

    // Add new alerts (avoid duplicates)
    const existingIds = new Set(incident.alertIds.map(id => id.toString()));
    const newAlerts = uniqueIds.filter(id => !existingIds.has(id));

    if (newAlerts.length > 0) {
      incident.alertIds.push(...newAlerts);
      incident.timeline.push({
        action: 'alert_added',
        performedBy: userId,
        details: `Added ${newAlerts.length} alert(s) to incident`,
        metadata: { alertIds: newAlerts },
      });
      await incident.save();

      // Update alert statuses
      await Alert.updateMany(
        { _id: { $in: newAlerts } },
        { status: 'investigating' }
      );

      await this.logAudit('INCIDENT_ALERT_ADDED', userId, {
        incidentId,
        alertIds: newAlerts,
      }, req);
    }

    return this.getIncidentById(incidentId);
  }

  // Remove alert from incident
  static async removeAlert(incidentId, alertId, userId, req) {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    incident.alertIds = incident.alertIds.filter(id => id.toString() !== alertId);
    incident.timeline.push({
      action: 'alert_removed',
      performedBy: userId,
      details: `Removed alert ${alertId} from incident`,
      metadata: { alertId },
    });

    await incident.save();

    await this.logAudit('INCIDENT_ALERT_REMOVED', userId, {
      incidentId,
      alertId,
    }, req);

    return this.getIncidentById(incidentId);
  }

  // Generate AI summary for incident
  static async generateSummary(incidentId, userId, req) {
    // Read the populated (lean) copy for building the summary text, but mutate
    // a real document - lean() returns a plain object with no .save().
    const incidentData = await this.getIncidentById(incidentId);

    const { ai } = await settingsService.get();
    const source = ai.configured ? 'ai' : 'template';
    const summary = ai.configured
      ? await aiService.summarizeIncident(incidentData, incidentData.alertIds || [], userId, req)
      : this.generateTemplateSummary(incidentData);

    const incident = await Incident.findById(incidentId);
    if (!incident) {
      throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
    }

    incident.aiSummary = summary;
    incident.aiGeneratedAt = new Date();
    incident.timeline.push({
      action: 'ai_summary_generated',
      performedBy: userId,
      details: source === 'ai' ? 'AI summary generated' : 'Template summary generated (AI not configured)',
    });
    await incident.save();

    await this.logAudit('INCIDENT_AI_SUMMARY', userId, {
      incidentId,
      source,
    }, req);

    return { summary, source };
  }

  // Template-based incident summary
  static generateTemplateSummary(incident) {
    const alerts = incident.alertIds || [];
    const alertCount = alerts.length;
    const criticalAlerts = alerts.filter(a => a.severity === 'critical').length;
    const highAlerts = alerts.filter(a => a.severity === 'high').length;

    let summary = `# Incident Summary: ${incident.title}\n\n`;
    summary += `**Incident ID:** ${incident._id}\n`;
    summary += `**Status:** ${incident.status}\n`;
    summary += `**Severity:** ${incident.severity}\n`;
    summary += `**Assigned To:** ${incident.assignedTo?.name || 'Unassigned'}\n`;
    summary += `**Created:** ${incident.createdAt}\n`;
    if (incident.closedAt) summary += `**Closed:** ${incident.closedAt}\n`;
    summary += `\n`;

    summary += `## Overview\n`;
    summary += `${incident.description}\n\n`;

    summary += `## Alerts (${alertCount} total)\n`;
    if (criticalAlerts > 0) summary += `- Critical: ${criticalAlerts}\n`;
    if (highAlerts > 0) summary += `- High: ${highAlerts}\n`;
    const mediumAlerts = alerts.filter(a => a.severity === 'medium').length;
    if (mediumAlerts > 0) summary += `- Medium: ${mediumAlerts}\n`;
    const lowAlerts = alerts.filter(a => ['low', 'informational'].includes(a.severity)).length;
    if (lowAlerts > 0) summary += `- Low/Informational: ${lowAlerts}\n`;
    summary += `\n`;

    summary += `## Timeline\n`;
    if (incident.timeline && incident.timeline.length > 0) {
      incident.timeline.forEach(entry => {
        const time = new Date(entry.timestamp).toLocaleString();
        summary += `- **${time}** - ${entry.action}: ${entry.details}\n`;
      });
    } else {
      summary += `No timeline entries.\n`;
    }
    summary += `\n`;

    if (incident.resolutionSummary) {
      summary += `## Resolution\n`;
      summary += `${incident.resolutionSummary}\n\n`;
    }

    summary += `---\n`;
    summary += `*This summary was automatically generated and should be reviewed by an analyst.*\n`;

    return summary;
  }

  // Get incident statistics
  static async getStats(filters = {}) {
    const { startDate, endDate } = filters;
    const query = {};

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const [total, byStatus, bySeverity, avgResolutionTime] = await Promise.all([
      Incident.countDocuments(query),
      Incident.aggregate([
        { $match: query },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: query },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: { ...query, status: 'resolved', closedAt: { $exists: true } } },
        { $project: { resolutionTime: { $subtract: ['$closedAt', '$createdAt'] } } },
        { $group: { _id: null, avgMs: { $avg: '$resolutionTime' } } },
      ]),
    ]);

    return {
      total,
      byStatus: byStatus.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {}),
      bySeverity: bySeverity.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {}),
      avgResolutionTimeHours: avgResolutionTime[0] 
        ? Math.round(avgResolutionTime[0].avgMs / (1000 * 60 * 60) * 10) / 10 
        : null,
    };
  }

  // Audit logging
  static async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'incident',
        resourceId: metadata.incidentId,
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const incidentService = IncidentService;