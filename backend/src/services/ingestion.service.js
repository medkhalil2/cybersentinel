import path from 'path';
import { parse } from 'csv-parse/sync';
import { env } from '../config/environment.js';
import { Import } from '../models/index.js';
import { AuditLog } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';

class IngestionService {
  // Supported file types
  static SUPPORTED_TYPES = {
    'application/json': ['.json'],
    'application/x-ndjson': ['.jsonl', '.ndjson'],
    'text/csv': ['.csv'],
    'text/plain': ['.txt', '.log'],
  };

  // Validate file type
  static validateFileType(mimetype, filename) {
    const ext = path.extname(filename).toLowerCase();
    
    for (const [mime, extensions] of Object.entries(this.SUPPORTED_TYPES)) {
      if (mime === mimetype || extensions.includes(ext)) {
        return mime;
      }
    }
    return null;
  }

  // Parse JSON Lines
  static parseJsonLines(content) {
    const lines = content.trim().split('\n').filter(line => line.trim());
    const records = [];
    const errors = [];

    for (let i = 0; i < lines.length; i++) {
      try {
        const record = JSON.parse(lines[i]);
        records.push({ line: i + 1, data: record });
      } catch (err) {
        errors.push({
          line: i + 1,
          message: `Invalid JSON: ${err.message}`,
          rawData: lines[i].substring(0, 200),
        });
      }
    }

    return { records, errors };
  }

  // Parse JSON Array
  static parseJsonArray(content) {
    try {
      const parsed = JSON.parse(content);
      if (!Array.isArray(parsed)) {
        throw new Error('JSON root must be an array');
      }
      return {
        records: parsed.map((data, i) => ({ line: i + 1, data })),
        errors: [],
      };
    } catch (err) {
      return {
        records: [],
        errors: [{
          line: 0,
          message: `Invalid JSON array: ${err.message}`,
          rawData: content.substring(0, 200),
        }],
      };
    }
  }

  // Parse CSV
  static parseCsv(content) {
    try {
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_quotes: true,
        relax_column_count: true,
      });

      return {
        records: records.map((data, i) => ({ line: i + 1, data })),
        errors: [],
      };
    } catch (err) {
      return {
        records: [],
        errors: [{
          line: 0,
          message: `CSV parse error: ${err.message}`,
          rawData: content.substring(0, 200),
        }],
      };
    }
  }

  // Process file based on type
  static async processFile(file, importRecord, userId, req) {
    const startTime = Date.now();
    // Windows tools (Excel, PowerShell) write a UTF-8 BOM. JSON.parse rejects
    // it and the CSV parser would glue it onto the first column name.
    const content = file.buffer.toString('utf-8').replace(/^\uFEFF/, '');
    const mimeType = this.validateFileType(file.mimetype, file.originalname);

    let result;
    switch (mimeType) {
      case 'application/x-ndjson':
      case 'application/json':
        if (file.originalname.toLowerCase().endsWith('.json')) {
          result = this.parseJsonArray(content);
        } else {
          result = this.parseJsonLines(content);
        }
        break;
      case 'text/csv':
        result = this.parseCsv(content);
        break;
      default:
        throw new AppError('Unsupported file type', 400, 'UNSUPPORTED_FILE_TYPE');
    }

    const { records, errors: parseErrors } = result;

    // Check record count limit
    if (records.length > env.MAX_RECORDS_PER_IMPORT) {
      throw new AppError(`Too many records in file (max ${env.MAX_RECORDS_PER_IMPORT})`, 400, 'TOO_MANY_RECORDS');
    }

    // Update import record
    importRecord.totalRecords = records.length;
    importRecord.status = 'processing';
    await importRecord.save();

    return {
      records: records.map(r => r.data),
      parseErrors,
      processingTimeMs: Date.now() - startTime,
    };
  }

  // Create import record
  static async createImportRecord(file, userId) {
    const mimeType = this.validateFileType(file.mimetype, file.originalname);
    const sourceType = mimeType === 'application/x-ndjson' ? 'jsonl' :
                      mimeType === 'application/json' ? 'json' : 'csv';

    return Import.create({
      filename: file.originalname,
      sourceType,
      uploadedBy: userId,
      fileSize: file.size,
      status: 'pending',
    });
  }

  // Update import record with results
  static async completeImport(importRecord, accepted, rejected, duplicateCount, errors, req) {
    importRecord.acceptedRecords = accepted;
    importRecord.rejectedRecords = rejected;
    importRecord.duplicateRecords = duplicateCount;
    // The full error list can exceed MongoDB's 16 MB document limit on a bad
    // file; keep a sample. rejectedRecords holds the true count.
    importRecord.errors = errors.slice(0, 100);
    importRecord.status = rejected > 0 && accepted === 0 ? 'failed' : 
                          rejected > 0 ? 'partial' : 'completed';
    await importRecord.save();

    await this.logAudit('IMPORT_COMPLETED', importRecord.uploadedBy, {
      importId: importRecord._id,
      filename: importRecord.filename,
      accepted,
      rejected,
      duplicates: duplicateCount,
    }, req);

    return importRecord;
  }

  // Fail import
  static async failImport(importRecord, error, req) {
    importRecord.status = 'failed';
    importRecord.errors = [{ line: 0, message: error.message }];
    await importRecord.save();

    await this.logAudit('IMPORT_FAILED', importRecord.uploadedBy, {
      importId: importRecord._id,
      filename: importRecord.filename,
      error: error.message,
    }, req);
  }

  // Audit logging
  static async logAudit(action, actorId, metadata, req) {
    try {
      await AuditLog.create({
        actorId,
        action,
        resourceType: 'import',
        resourceId: metadata.importId,
        metadata,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('user-agent'),
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  }
}

export const ingestionService = IngestionService;