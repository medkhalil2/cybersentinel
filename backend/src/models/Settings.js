import mongoose from 'mongoose';

// Singleton document (key = 'global'). Defaults live in settings.service.js so
// that a missing document and a partially filled one behave identically.
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    general: {
      platformName: String,
      timezone: String,
      dateFormat: String,
    },
    security: {
      sessionTimeoutMinutes: Number,
      maxFailedAttempts: Number,
      lockoutMinutes: Number,
      passwordMinLength: Number,
    },
    retention: {
      eventsDays: Number,
      alertsDays: Number,
      incidentsDays: Number,
      auditLogsDays: Number,
      importsDays: Number,
    },
    ai: {
      enabled: Boolean,
      apiUrl: String,
      model: String,
      apiKeyEncrypted: { type: String, select: false },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, versionKey: false }
);

export const Settings = mongoose.model('Settings', settingsSchema);
