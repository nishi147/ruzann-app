import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import teacherRoutes from './routes/teacherRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import batchRoutes from './routes/batchRoutes.js';
import classRoutes from './routes/classRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import monitoringRoutes from './routes/monitoringRoutes.js';
import penaltyRoutes from './routes/penaltyRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import whatsappRoutes from './routes/whatsappRoutes.js';
import materialRoutes from './routes/materialRoutes.js';

dotenv.config();

export const createApp = (io = null) => {
  const app = express();
  app.set('trust proxy', 1);

  if (io) {
    app.set('io', io);
  }

  const allowedOrigins = [
    process.env.CLIENT_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    'http://localhost:5173',
  ].filter(Boolean);

  const corsOrigin = (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || (origin && origin.endsWith('.vercel.app'))) {
      return callback(null, true);
    }
    return callback(null, false);
  };

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(
    express.json({
      limit: '10mb',
      type: ['application/json', 'application/webhook+json'],
      verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { message: 'Too many authentication attempts, please try again later.' },
  });
  app.use('/api/auth/login', authLimiter);

  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Connect DB on every serverless invocation (cached after first call)
  app.use('/api', async (req, res, next) => {
    try {
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'RUZANN LMS API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/teachers', teacherRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/batches', batchRoutes);
  app.use('/api/classes', classRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/class-monitoring', monitoringRoutes);
  app.use('/api/penalties', penaltyRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/whatsapp', whatsappRoutes);
  app.use('/api/materials', materialRoutes);

  // Global error handler
  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
      message: err.message || 'Internal Server Error',
    });
  });

  return app;
};

// Default Express app export for Vercel Services (framework: "express", entrypoint: "app.js")
const app = createApp();
export default app;
