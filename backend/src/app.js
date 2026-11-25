import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { ZodError } from 'zod';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import tasksRoutes from './modules/tasks/tasks.routes.js';
import issuesRoutes from './modules/issues/issues.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import offRequestsRoutes from './modules/offRequests/offRequests.routes.js';
import productivityRoutes from './modules/productivity/productivity.routes.js';
import customersRoutes from './modules/customers/customers.routes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost')
  .split(',')
  .map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '256kb' }));

// API Routes
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
    meta: {},
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/tasks', tasksRoutes);
app.use('/api/v1/issues', issuesRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/off-requests', offRequestsRoutes);
app.use('/api/v1/productivity', productivityRoutes);
app.use('/api/v1/customers', customersRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      details: [],
    },
  });
});

// Centralized error handler
app.use((err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: err.errors[0]?.message || 'Dữ liệu không hợp lệ',
        details: err.errors,
      },
    });
  }

  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: statusCode === 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      details: err.details || [],
    },
  });
});

export default app;
