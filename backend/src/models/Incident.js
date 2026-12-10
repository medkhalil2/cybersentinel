import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    severity: {
      type: String,
      enum: ['informational', 'low', 'medium', 'high', 'critical'],
      required: [true, 'Severity is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['new', 'under_investigation', 'contained', 'resolved'],
      default: 'new',
      index: true,
    },
    alertIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Alert',
      },
    ],
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    timeline: [
      {
        timestamp: {
          type: Date,
          default: Date.now,
        },
        action: {
          type: String,
          required: true,
          enum: [
            'created',
            'status_changed',
            'alert_added',
            'alert_removed',
            'note_added',
            'assigned',
            'reassigned',
            'ai_summary_generated',
            'report_generated',
          ],
        },
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        details: {
          type: String,
          maxlength: [1000, 'Details cannot exceed 1000 characters'],
        },
        metadata: {
          type: mongoose.Schema.Types.Mixed,
          default: {},
        },
      },
    ],
    resolutionSummary: {
      type: String,
      maxlength: [5000, 'Resolution summary cannot exceed 5000 characters'],
    },
    aiSummary: {
      type: String,
      maxlength: [5000, 'AI summary cannot exceed 5000 characters'],
    },
    aiGeneratedAt: {
      type: Date,
    },
    closedAt: {
      type: Date,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound indexes
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ assignedTo: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });

// Text index for search
incidentSchema.index({
  title: 'text',
  description: 'text',
  resolutionSummary: 'text',
});

export const Incident = mongoose.model('Incident', incidentSchema);