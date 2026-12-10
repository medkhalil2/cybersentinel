import mongoose from 'mongoose';
import { DETECTORS } from '../config/detectors.js';

const detectionRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Rule name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      trim: true,
      maxlength: [50, 'Event type cannot exceed 50 characters'],
    },
    detector: {
      type: String,
      enum: DETECTORS,
      default: 'field_match',
    },
    conditions: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Conditions are required'],
      validate: {
        validator: function (v) {
          // Basic validation - ensure it's an object with expected structure
          return v && typeof v === 'object';
        },
        message: 'Conditions must be a valid object',
      },
    },
    severity: {
      type: String,
      enum: ['informational', 'low', 'medium', 'high', 'critical'],
      required: [true, 'Severity is required'],
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    investigationNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Investigation notes cannot exceed 2000 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes
detectionRuleSchema.index({ eventType: 1, enabled: 1 });
detectionRuleSchema.index({ enabled: 1, createdAt: -1 });

export const DetectionRule = mongoose.model('DetectionRule', detectionRuleSchema);