import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ingestionService } from '../services/ingestion.service.js';
import { Import } from '../models/index.js';
import mongoose from 'mongoose';

describe('IngestionService', () => {
  beforeEach(async () => {
    await Import.deleteMany({});
  });

  describe('validateFileType', () => {
    it('should return mime type for valid JSON Lines files', () => {
      // First match in SUPPORTED_TYPES for .jsonl is application/x-ndjson
      expect(ingestionService.validateFileType('application/x-ndjson', 'test.jsonl')).toBe('application/x-ndjson');
      // If mimetype is application/json, it matches first
      expect(ingestionService.validateFileType('application/json', 'test.jsonl')).toBe('application/json');
    });

    it('should return mime type for valid JSON Array files', () => {
      expect(ingestionService.validateFileType('application/json', 'test.json')).toBe('application/json');
    });

    it('should return mime type for valid CSV files', () => {
      expect(ingestionService.validateFileType('text/csv', 'test.csv')).toBe('text/csv');
    });

    it('should return null for unsupported file types', () => {
      expect(ingestionService.validateFileType('application/pdf', 'test.pdf')).toBeNull();
      expect(ingestionService.validateFileType('application/msword', 'test.doc')).toBeNull();
      expect(ingestionService.validateFileType('image/png', 'test.png')).toBeNull();
    });

    it('should match by extension when mimetype not found', () => {
      // .jsonl extension matches application/x-ndjson
      expect(ingestionService.validateFileType('unknown/mime', 'test.jsonl')).toBe('application/x-ndjson');
      // .json extension matches application/json
      expect(ingestionService.validateFileType('unknown/mime', 'test.json')).toBe('application/json');
      // .csv extension matches text/csv
      expect(ingestionService.validateFileType('unknown/mime', 'test.csv')).toBe('text/csv');
    });

    it('should return null for completely unknown files', () => {
      expect(ingestionService.validateFileType('unknown/mime', 'test.xyz')).toBeNull();
    });
  });

  describe('parseJsonLines', () => {
    it('should parse valid JSON Lines', () => {
      const content = `{"id": 1, "name": "test1"}\n{"id": 2, "name": "test2"}\n`;
      const result = ingestionService.parseJsonLines(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.records[0].data).toEqual({ id: 1, name: 'test1' });
      expect(result.records[1].data).toEqual({ id: 2, name: 'test2' });
      expect(result.errors).toHaveLength(0);
    });

    it('should handle empty lines', () => {
      const content = `{"id": 1}\n\n{"id": 2}\n`;
      const result = ingestionService.parseJsonLines(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should capture errors for invalid JSON lines', () => {
      const content = `{"id": 1}\n{invalid json}\n{"id": 2}\n`;
      const result = ingestionService.parseJsonLines(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].line).toBe(2);
      expect(result.errors[0].message).toContain('Invalid JSON');
    });
  });

  describe('parseJsonArray', () => {
    it('should parse valid JSON array', () => {
      const content = `[{"id": 1}, {"id": 2}]`;
      const result = ingestionService.parseJsonArray(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.records[0].data).toEqual({ id: 1 });
      expect(result.records[1].data).toEqual({ id: 2 });
      expect(result.errors).toHaveLength(0);
    });

    it('should return error for non-array JSON', () => {
      const content = `{"id": 1}`;
      const result = ingestionService.parseJsonArray(content);
      
      expect(result.records).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('JSON root must be an array');
    });

    it('should return error for invalid JSON', () => {
      const content = `[{invalid}]`;
      const result = ingestionService.parseJsonArray(content);
      
      expect(result.records).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Invalid JSON array');
    });
  });

  describe('parseCsv', () => {
    it('should parse valid CSV with headers', () => {
      const content = `id,name\n1,test1\n2,test2\n`;
      const result = ingestionService.parseCsv(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.records[0].data).toEqual({ id: '1', name: 'test1' });
      expect(result.records[1].data).toEqual({ id: '2', name: 'test2' });
      expect(result.errors).toHaveLength(0);
    });

    it('should handle quoted fields', () => {
      const content = `id,message\n1,"hello, world"\n2,"test"\n`;
      const result = ingestionService.parseCsv(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.records[0].data.message).toBe('hello, world');
    });

    it('should handle empty lines', () => {
      const content = `id,name\n1,test1\n\n2,test2\n`;
      const result = ingestionService.parseCsv(content);
      
      expect(result.records).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('createImportRecord', () => {
    it('should create import record with correct source type for jsonl', async () => {
      const userId = new mongoose.Types.ObjectId();
      const mockFile = {
        originalname: 'test.jsonl',
        mimetype: 'application/x-ndjson', // matches first
        size: 100
      };
      
      const importRecord = await ingestionService.createImportRecord(mockFile, userId);
      expect(importRecord).toBeDefined();
      expect(importRecord.filename).toBe('test.jsonl');
      expect(importRecord.sourceType).toBe('jsonl');
      expect(importRecord.totalRecords).toBe(0);
      expect(importRecord.status).toBe('pending');
      expect(importRecord.uploadedBy.toString()).toBe(userId.toString());
    });

    it('should create import record with source type json for application/json', async () => {
      const userId = new mongoose.Types.ObjectId();
      const mockFile = {
        originalname: 'test.json',
        mimetype: 'application/json',
        size: 100
      };
      
      const importRecord = await ingestionService.createImportRecord(mockFile, userId);
      expect(importRecord.sourceType).toBe('json');
    });

    it('should create import record with source type csv for text/csv', async () => {
      const userId = new mongoose.Types.ObjectId();
      const mockFile = {
        originalname: 'test.csv',
        mimetype: 'text/csv',
        size: 100
      };
      
      const importRecord = await ingestionService.createImportRecord(mockFile, userId);
      expect(importRecord.sourceType).toBe('csv');
    });

    it('should access SUPPORTED_TYPES from ingestionService', () => {
      expect(ingestionService.SUPPORTED_TYPES).toBeDefined();
      expect(ingestionService.SUPPORTED_TYPES['application/json']).toContain('.json');
      expect(ingestionService.SUPPORTED_TYPES['application/x-ndjson']).toContain('.jsonl');
      expect(ingestionService.SUPPORTED_TYPES['text/csv']).toContain('.csv');
    });
  });

  describe('completeImport', () => {
    it('should update import record with results - partial status when both accepted and rejected', async () => {
      const userId = new mongoose.Types.ObjectId();
      const importRecord = await Import.create({
        filename: 'test.jsonl',
        sourceType: 'jsonl',
        uploadedBy: userId,
        totalRecords: 10,
        status: 'processing'
      });

      const mockReq = { userId: userId.toString(), ip: '127.0.0.1' };
      
      await ingestionService.completeImport(importRecord, 8, 2, 0, [], mockReq);
      
      const updated = await Import.findById(importRecord._id);
      expect(updated.acceptedRecords).toBe(8);
      expect(updated.rejectedRecords).toBe(2);
      expect(updated.status).toBe('partial'); // both accepted and rejected > 0
    });

    it('should mark import as completed when all accepted', async () => {
      const userId = new mongoose.Types.ObjectId();
      const importRecord = await Import.create({
        filename: 'test.jsonl',
        sourceType: 'jsonl',
        uploadedBy: userId,
        totalRecords: 5,
        status: 'processing'
      });

      const mockReq = { userId: userId.toString(), ip: '127.0.0.1' };
      
      await ingestionService.completeImport(importRecord, 5, 0, 0, [], mockReq);
      
      const updated = await Import.findById(importRecord._id);
      expect(updated.status).toBe('completed');
    });

    it('should mark import as failed when all records rejected', async () => {
      const userId = new mongoose.Types.ObjectId();
      const importRecord = await Import.create({
        filename: 'test.jsonl',
        sourceType: 'jsonl',
        uploadedBy: userId,
        totalRecords: 5,
        status: 'processing'
      });

      const mockReq = { userId: userId.toString(), ip: '127.0.0.1' };
      
      await ingestionService.completeImport(importRecord, 0, 5, 0, [], mockReq);
      
      const updated = await Import.findById(importRecord._id);
      expect(updated.status).toBe('failed');
    });
  });

  describe('failImport', () => {
    it('should mark import as failed with error', async () => {
      const userId = new mongoose.Types.ObjectId();
      const importRecord = await Import.create({
        filename: 'test.jsonl',
        sourceType: 'jsonl',
        uploadedBy: userId,
        totalRecords: 0,
        status: 'processing'
      });

      const mockReq = { userId: userId.toString(), ip: '127.0.0.1' };
      
      // failImport modifies the importRecord directly, so use the returned value
      await ingestionService.failImport(importRecord, new Error('Processing failed'), mockReq);
      
      // Re-fetch from database using the same ID
      const updated = await Import.findById(importRecord._id);
      expect(updated.status).toBe('failed');
      expect(updated.errors).toHaveLength(1);
      expect(updated.errors[0].message).toContain('Processing failed');
    });
  });
});