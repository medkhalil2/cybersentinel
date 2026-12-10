import mongoose from 'mongoose';
import { env } from './environment.js';

let isConnected = false;

export async function connectDatabase() {
  if (isConnected) {
    console.log('Database already connected');
    return;
  }

  try {
    const credentials = env.MONGODB_USER ? { user: env.MONGODB_USER, pass: env.MONGODB_PASSWORD } : {};
    const conn = await mongoose.connect(env.MONGODB_URI, {
      ...credentials,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    isConnected = true;
    console.log(`MongoDB connected: ${conn.connection.host}`);

    // Connection event handlers
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
      isConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
      isConnected = false;
    });

    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected');
      isConnected = true;
    });

    return conn;
  } catch (error) {
    console.error('MongoDB connection failed:', error);
    throw error;
  }
}

export function getConnectionStatus() {
  return { readyState: mongoose.connection.readyState };
}