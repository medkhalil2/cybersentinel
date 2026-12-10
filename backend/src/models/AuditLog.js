import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor ID is required'],
      index: true,
    },
    action: {
      type: String,
      required: [true, 'Action is required'],
      trim: true,
      maxlength: [100, 'Action cannot exceed 100 characters'],
      enum: [
        'USER_LOGIN',
        'USER_LOGIN_FAILED',
        'USER_LOGOUT',
        'USER_CREATED',
        'USER_UPDATED',
        'USER_DEACTIVATED',
        'USER_ROLE_CHANGED',
        'IMPORT_STARTED',
        'IMPORT_COMPLETED',
        'IMPORT_FAILED',
        'EVENT_CREATED',
        'RULE_CREATED',
        'RULE_UPDATED',
        'RULE_ENABLED',
        'RULE_DISABLED',
        'RULE_DELETED',
        'ALERT_CREATED',
        'ALERT_STATUS_CHANGED',
        'ALERT_ASSIGNED',
        'ALERT_NOTE_ADDED',
        'ALERT_AI_EXPLANATION',
        'INCIDENT_CREATED',
        'INCIDENT_UPDATED',
        'INCIDENT_STATUS_CHANGED',
        'INCIDENT_ALERT_ADDED',
        'INCIDENT_ALERT_REMOVED',
        'INCIDENT_NOTE_ADDED',
        'INCIDENT_AI_SUMMARY',
        'INCIDENT_ASSIGNED',
        'REPORT_GENERATED',
        'SETTINGS_CHANGED',
      ],
    },
    resourceType: {
      type: String,
      required: [true, 'Resource type is required'],
      trim: true,
      maxlength: [50, 'Resource type cannot exceed 50 characters'],
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      maxlength: [45, 'IP address cannot exceed 45 characters'],
    },
    userAgent: {
      type: String,
      maxlength: [500, 'User agent cannot exceed 500 characters'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Indexes
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1 });
auditLogSchema.index({ createdAt: -1 });

// TTL index - keep audit logs for 1 year (optional, can be adjusted)
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 31536000 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);