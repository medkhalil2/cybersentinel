import { Event, Import } from '../models/index.js';
import { ingestionService } from '../services/index.js';
import { normalizationService } from '../services/index.js';
import { detectionService } from '../services/index.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import multer from 'multer';
import path from 'node:path';
import { env } from '../config/environment.js';
import { escapeRegExp } from '../utils/regex.js';

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
  },
  // Extension decides the parser (see IngestionService.validateFileType), so
  // only extensions the parsers actually handle are accepted.
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.json', '.jsonl', '.ndjson', '.csv'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new AppError('Invalid file type. Allowed: JSON, JSONL, CSV', 400, 'INVALID_FILE_TYPE'));
    }
  },
});

export const uploadMiddleware = upload.single('file');

export const createImport = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'No file uploaded',
      code: 'NO_FILE',
    });
  }

  // Create import record
  const importRecord = await ingestionService.createImportRecord(req.file, req.userId);

  try {
    // Process file
    const { records, parseErrors, processingTimeMs } = await ingestionService.processFile(
      req.file,
      importRecord,
      req.userId,
      req
    );

    // Normalize events
    const sourceType = importRecord.sourceType === 'jsonl' ? 'jsonl' : 
                       importRecord.sourceType === 'json' ? 'json' : 'csv';
    const { events, errors: normalizationErrors } = normalizationService.normalizeEvents(
      records,
      sourceType,
      importRecord._id
    );

    // Save events. Records that fail schema validation come back as errors
    // instead of vanishing.
    const { saved, duplicates, errors: saveErrors } = await normalizationService.saveEvents(
      events,
      importRecord._id,
      req.userId,
      req
    );

    const allErrors = [...parseErrors, ...normalizationErrors, ...saveErrors];

    // Re-fetch saved events with _id for detection
    const savedEvents = await Event.find({ importId: importRecord._id }).lean();

    // Run detection on saved events (with _id)
    const alerts = await detectionService.evaluateEvents(savedEvents, req);

    // Complete import
    await ingestionService.completeImport(
      importRecord,
      saved,
      allErrors.length,
      duplicates,
      allErrors,
      req
    );

    res.status(201).json({
      success: true,
      data: {
        importId: importRecord._id,
        filename: importRecord.filename,
        totalRecords: importRecord.totalRecords,
        acceptedRecords: saved,
        rejectedRecords: allErrors.length,
        duplicateRecords: duplicates,
        alertsGenerated: alerts.length,
        processingTimeMs,
        errors: allErrors.slice(0, 100), // Limit error details
      },
    });

  } catch (error) {
    await ingestionService.failImport(importRecord, error, req);
    throw error;
  }
});

export const listImports = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    sourceType,
    startDate,
    endDate,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const query = {};
  if (status) query.status = status;
  if (sourceType) query.sourceType = sourceType;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [imports, total] = await Promise.all([
    Import.find(query)
      .populate('uploadedBy', 'name email')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Import.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: imports,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const getImport = asyncHandler(async (req, res) => {
  const importRecord = await Import.findById(req.params.id)
    .populate('uploadedBy', 'name email')
    .lean();

  if (!importRecord) {
    return res.status(404).json({
      success: false,
      error: 'Import not found',
      code: 'IMPORT_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    data: importRecord,
  });
});

export const listEvents = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 50,
    source,
    eventType,
    severity,
    username,
    sourceIp,
    hostname,
    startDate,
    endDate,
    search,
    tags,
    sortBy = 'timestamp',
    sortOrder = 'desc',
  } = req.query;

  const query = {};

  if (source) query.source = source;
  if (eventType) query.eventType = eventType;
  if (severity) query.severity = severity;
  if (username) query.username = { $regex: escapeRegExp(username), $options: 'i' };
  if (sourceIp) query.sourceIp = sourceIp;
  if (hostname) query.hostname = { $regex: escapeRegExp(hostname), $options: 'i' };
  if (startDate || endDate) {
    query.timestamp = {};
    if (startDate) query.timestamp.$gte = new Date(startDate);
    if (endDate) query.timestamp.$lte = new Date(endDate);
  }
  if (search) {
    query.$text = { $search: search };
  }
  if (tags) {
    query.tags = { $in: tags.split(',') };
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [events, total] = await Promise.all([
    Event.find(query)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Event.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: events,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const getEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id).lean();

  if (!event) {
    return res.status(404).json({
      success: false,
      error: 'Event not found',
      code: 'EVENT_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    data: event,
  });
});

export const getEventStats = asyncHandler(async (req, res) => {
  const { startDate, endDate, groupBy = 'day' } = req.query;

  const query = {};
  if (startDate || endDate) {
    query.timestamp = {};
    if (startDate) query.timestamp.$gte = new Date(startDate);
    if (endDate) query.timestamp.$lte = new Date(endDate);
  }

  let dateFormat;
  switch (groupBy) {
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

  const [byType, bySeverity, overTime] = await Promise.all([
    Event.aggregate([
      { $match: query },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Event.aggregate([
      { $match: query },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Event.aggregate([
      { $match: query },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$timestamp' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      byType: byType.map(item => ({ type: item._id, count: item.count })),
      bySeverity: bySeverity.map(item => ({ severity: item._id, count: item.count })),
      overTime: overTime.map(item => ({ period: item._id, count: item.count })),
    },
  });
});
// Distinct values for the Events filter dropdowns. A DB-side `distinct` is
// cheap on the indexed fields and, unlike sampling a page of events, never
// misses a value that only occurs in older data.
export const getEventFacets = asyncHandler(async (req, res) => {
  const [sources, eventTypes] = await Promise.all([
    Event.distinct('source'),
    Event.distinct('eventType'),
  ]);

  res.json({
    success: true,
    data: {
      sources: sources.filter(Boolean).sort(),
      eventTypes: eventTypes.filter(Boolean).sort(),
    },
  });
});
