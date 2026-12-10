import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      required: [true, 'Timestamp is required'],
    },
    source: {
      type: String,
      required: [true, 'Source is required'],
      trim: true,
      maxlength: [50, 'Source cannot exceed 50 characters'],
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      trim: true,
      maxlength: [50, 'Event type cannot exceed 50 characters'],
    },
    severity: {
      type: String,
      enum: ['informational', 'low', 'medium', 'high', 'critical'],
      default: 'informational',
    },
    username: {
      type: String,
      trim: true,
      maxlength: [100, 'Username cannot exceed 100 characters'],
    },
    sourceIp: {
      type: String,
      trim: true,
      maxlength: [45, 'Source IP cannot exceed 45 characters'],
    },
    hostname: {
      type: String,
      trim: true,
      maxlength: [255, 'Hostname cannot exceed 255 characters'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    rawEvent: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    importId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Import',
      index: true,
    },
    // SHA-256 of the identifying fields. Lets the database reject a
    // re-imported event instead of storing (and alerting on) it twice.
    fingerprint: {
      type: String,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Compound indexes for common query patterns
eventSchema.index({ timestamp: -1 });
// Unique only where a fingerprint exists: events stored before this field was
// added have none and must not collide with each other.
eventSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { fingerprint: { $type: 'string' } } });
eventSchema.index({ createdAt: 1 }); // retention purge
eventSchema.index({ eventType: 1, timestamp: -1 });
eventSchema.index({ source: 1, timestamp: -1 });
eventSchema.index({ username: 1, timestamp: -1 });
eventSchema.index({ severity: 1, timestamp: -1 });
eventSchema.index({ 'rawEvent.user': 1, timestamp: -1 });

// Text index for search
eventSchema.index({
  message: 'text',
  username: 'text',
  hostname: 'text',
  source: 'text',
});

export const Event = mongoose.model('Event', eventSchema);