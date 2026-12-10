import mongoose from 'mongoose';

const importSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: [true, 'Filename is required'],
      trim: true,
      maxlength: [255, 'Filename cannot exceed 255 characters'],
    },
    sourceType: {
      type: String,
      required: [true, 'Source type is required'],
      enum: ['jsonl', 'json', 'csv'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploaded by is required'],
      index: true,
    },
    totalRecords: {
      type: Number,
      default: 0,
      min: 0,
    },
    acceptedRecords: {
      type: Number,
      default: 0,
      min: 0,
    },
    rejectedRecords: {
      type: Number,
      default: 0,
      min: 0,
    },
    duplicateRecords: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'partial'],
      default: 'pending',
      index: true,
    },
    errors: [
      {
        line: Number,
        message: String,
        rawData: mongoose.Schema.Types.Mixed,
      },
    ],
    fileSize: {
      type: Number,
      default: 0,
    },
    processingTimeMs: {
      type: Number,
      default: 0,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
    // `errors` is a reserved Mongoose pathname. It is intentional here (it
    // stores per-row import failures) and is only ever read/written directly.
    suppressReservedKeysWarning: true,
  }
);

// Indexes
importSchema.index({ uploadedBy: 1, createdAt: -1 });
importSchema.index({ status: 1, createdAt: -1 });

export const Import = mongoose.model('Import', importSchema);