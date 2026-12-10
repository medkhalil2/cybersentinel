import { beforeAll, afterAll, beforeEach, vi } from 'vitest';

// Set test environment BEFORE any other imports
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/cybersentinel_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-that-is-at-least-32-chars-long';
process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:4200';
process.env.RATE_LIMIT_WINDOW_MS = process.env.RATE_LIMIT_WINDOW_MS || '900000';
process.env.RATE_LIMIT_MAX_REQUESTS = process.env.RATE_LIMIT_MAX_REQUESTS || '1000';
process.env.AUTH_RATE_LIMIT_MAX_REQUESTS = process.env.AUTH_RATE_LIMIT_MAX_REQUESTS || '10';
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'error';
process.env.MAX_FILE_SIZE_MB = process.env.MAX_FILE_SIZE_MB || '10';
process.env.MAX_RECORDS_PER_IMPORT = process.env.MAX_RECORDS_PER_IMPORT || '10000';

// Import mongoose after env is set
import mongoose from 'mongoose';

// Global test setup
beforeAll(async () => {
  // Connect to test database
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    console.log('Test database connected');
  } catch (error) {
    console.warn('Test database connection failed:', error.message);
  }
}, 15000);

// Global test teardown
afterAll(async () => {
  try {
    await mongoose.connection.close();
    console.log('Test database disconnected');
  } catch (error) {
    console.warn('Test database disconnect error:', error.message);
  }
}, 15000);

// Clear database between tests
beforeEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
}, 10000);

// Mock console.error to reduce noise in tests
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = vi.fn();
});
afterAll(() => {
  console.error = originalConsoleError;
});