import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import winston from 'winston';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load environment variables
dotenv.config();

// Import config
import { env } from './config/environment.js';
import { connectDatabase, getConnectionStatus } from './config/database.js';

// Import middleware
import { 
  apiRateLimiter, 
  sanitizeInput,
  errorHandler, 
  notFoundHandler 
} from './middleware/index.js';

// Import routes
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import eventRoutes from './routes/event.routes.js';
import alertRoutes from './routes/alert.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import ruleRoutes from './routes/rule.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import { csrfProtection } from './middleware/csrf.js';
import { bootstrap } from './services/bootstrap.service.js';
import { scheduleRetention } from './services/retention.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveFrontendDist() {
  const dir = env.FRONTEND_DIST ? path.resolve(env.FRONTEND_DIST) : path.resolve(__dirname, '../public');
  return fs.existsSync(path.join(dir, 'index.html')) ? dir : null;
}

// Import models (to ensure they're registered)
import './models/index.js';

// Create Express app
const app = express();

// Configure logger
const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'cybersentinel-api' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
  ],
});

// Make logger available globally
global.logger = logger;

// Behind a reverse proxy, trust its X-Forwarded-For so rate limits and audit
// logs see real client addresses.
if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS configuration
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Cookie parsing
app.use(cookieParser());

// Input sanitization
app.use(sanitizeInput);

// General rate limiting
app.use(apiRateLimiter);

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('HTTP Request', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      userId: req.userId,
    });
  });
  next();
});

// Health check (no auth). Answers 503 while MongoDB is unreachable so the
// Docker HEALTHCHECK and load balancers see the real state; connection
// details are not exposed.
const healthHandler = (req, res) => {
  const healthy = getConnectionStatus().readyState === 1;
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
};
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// API routes. State-changing requests must carry the CSRF header.
const apiPrefix = '/api/v1';
app.use(apiPrefix, csrfProtection);

app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/users`, userRoutes);
app.use(`${apiPrefix}/imports`, eventRoutes);
app.use(`${apiPrefix}/alerts`, alertRoutes);
app.use(`${apiPrefix}/incidents`, incidentRoutes);
app.use(`${apiPrefix}/rules`, ruleRoutes);
app.use(`${apiPrefix}/dashboard`, dashboardRoutes);
app.use(`${apiPrefix}/settings`, settingsRoutes);

// Serve the built Angular app (single-container deployments). Unknown GETs
// fall through to index.html so client-side routes survive a refresh.
const frontendDist = resolveFrontendDist();
if (frontendDist) {
  app.use(express.static(frontendDist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/|health).*/, (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
}

// 404 handler for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
async function startServer() {
  try {
    // Connect to database
    await connectDatabase();
    await bootstrap(logger);
    scheduleRetention(logger);

    // Start HTTP server
    const server = app.listen(env.PORT, () => {
      logger.info(`Server started on port ${env.PORT}`, {
        environment: env.NODE_ENV,
        port: env.PORT,
      });
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      logger.info(`${signal} received, shutting down gracefully`);
      server.close(async () => {
        logger.info('HTTP server closed');
        await import('mongoose').then(m => m.default.connection.close());
        logger.info('Database connection closed');
        process.exit(0);
      });

      // Force close after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start server', { error: error.message, stack: error.stack });
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

startServer();

export default app;