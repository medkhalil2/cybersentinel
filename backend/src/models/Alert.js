import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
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
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: ['informational', 'low', 'medium', 'high', 'critical'],
      required: [true, 'Severity is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['new', 'acknowledged', 'investigating', 'resolved', 'false_positive'],
      default: 'new',
      index: true,
    },
    ruleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DetectionRule',
      required: [true, 'Rule ID is required'],
      index: true,
    },
    eventIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
      },
    ],
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    firstSeen: {
      type: Date,
      required: [true, 'First seen is required'],
      index: true,
    },
    lastSeen: {
      type: Date,
      required: [true, 'Last seen is required'],
    },
    notes: [
      {
        author: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        content: {
          type: String,
          required: true,
          maxlength: [2000, 'Note cannot exceed 2000 characters'],
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    aiExplanation: {
      type: String,
      maxlength: [5000, 'AI explanation cannot exceed 5000 characters'],
    },
    aiGeneratedAt: {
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
alertSchema.index({ status: 1, severity: 1, createdAt: -1 });
alertSchema.index({ ruleId: 1, createdAt: -1 });
alertSchema.index({ assignedTo: 1, status: 1 });
alertSchema.index({ firstSeen: -1 });

// Text index for search
alertSchema.index({
  title: 'text',
  description: 'text',
});

export const Alert = mongoose.model('Alert', alertSchema);