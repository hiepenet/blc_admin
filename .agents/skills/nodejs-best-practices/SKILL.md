---
name: nodejs-best-practices
description: Best practices for Node.js backend development, async/await error management, unhandled rejection safety, memory management, graceful shutdown, and secure structured logging.
---

# Node.js Best Practices & Server Reliability

## 1. Overview & Architecture

This skill defines the technical standards for writing scalable, resilient, and observable server-side code in Node.js (ES Modules).

### Core Tenets
1. **Never block the event loop**: Offload heavy computational work, stream large payloads, and always use non-blocking asynchronous APIs.
2. **Explicit error boundaries**: All asynchronous paths must be caught and routed through centralized error handling.
3. **Fail safely on uncaught exceptions**: Differentiate between operational errors and fatal programmer bugs.
4. **Clean lifecycle management**: Respond gracefully to process termination signals (`SIGTERM`, `SIGINT`) by closing connections and finishing in-flight requests.
5. **Zero secret leakage**: Structured logging must redact sensitive tokens, passwords, cookies, and personal data.

---

## 2. Async/Await & Error Handling

### 2.1 Async Route Handler Wrapper
Avoid repetitive `try/catch` boilerplate across every Express controller by using a higher-order wrapper function:

```javascript
// backend/src/utils/asyncHandler.js
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
```

*Usage in controllers:*
```javascript
import { asyncHandler } from '../utils/asyncHandler.js';
import * as userService from './user.service.js';

export const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.findUserById(req.params.id);
  res.status(200).json({
    success: true,
    data: user,
  });
});
```

### 2.2 Operational Errors vs. Programmer Bugs
Create a standardized `AppError` class to distinguish predicted operational errors (4xx/expected 5xx) from fatal code bugs:

```javascript
// backend/src/errors/AppError.js
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true; // Flag identifying predictable operational errors

    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details = []) {
    super(message, 404, 'NOT_FOUND', details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = []) {
    super(message, 422, 'VALIDATION_ERROR', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', details = []) {
    super(message, 401, 'UNAUTHORIZED', details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Permission denied', details = []) {
    super(message, 403, 'FORBIDDEN', details);
  }
}
```

### 2.3 Centralized Express Error Middleware
Express requires four arguments `(err, req, res, next)` for an error handler middleware. Place this at the end of the middleware chain:

```javascript
// backend/src/middlewares/errorHandler.js
import { logger } from '../utils/logger.js';

export const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const isOperational = err.isOperational || false;

  // Log error with correlation context
  if (statusCode >= 500) {
    logger.error('Unhandled or server error encountered', {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
      error: {
        name: err.name,
        message: err.message,
        stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
      },
    });
  } else {
    logger.warn('Operational error handled', {
      requestId: req.id,
      statusCode,
      code,
      message: err.message,
    });
  }

  // Consistent API error envelope (Never leak stack trace in production)
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: isOperational ? err.message : 'An unexpected error occurred. Please try again later.',
      details: err.details || [],
    },
  });
};
```

---

## 3. Process Safety & Unhandled Rejections

Never allow an unhandled promise rejection to pass silently. Node.js processes should monitor and act on unhandled events:

```javascript
// backend/src/server.js
import { logger } from './utils/logger.js';
import { prisma } from './database/prisma.js';

// Catch unhandled Promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection detected', {
    reason: reason instanceof Error ? reason.stack : reason,
  });
  // In production, initiate graceful shutdown so orchestrators (Docker/K8s) can restart a clean container
  gracefulShutdown('unhandledRejection', 1);
});

// Catch synchronous exceptions that slipped through
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception occurred — terminating process', {
    message: error.message,
    stack: error.stack,
  });
  // Must exit: process memory state may be corrupted
  process.exit(1);
});
```

---

## 4. Memory Safety & Resource Management

### 4.1 Common Memory Leak Vectors
1. **Unbounded Collections/Caches**: Never use raw global JS objects/arrays as in-memory caches without maximum size limits (LRU cache) and TTL expiration.
2. **Event Listeners**: Always clean up event listeners when the scope ends (`emitter.removeListener()` or use `AbortSignal`).
3. **Dangling Timers**: Clear intervals and timeouts (`clearInterval`, `clearTimeout`) when tasks finish or abort.

### 4.2 Stream Large Payloads
Do not buffer large files, report exports, or huge database result sets entirely in memory (`Buffer` or massive arrays):
- Use Node.js streams (`stream.Readable.toWeb` or pipeline) when serving file downloads.
- Use database cursor pagination instead of querying 50,000 rows with `findMany()`.

---

## 5. Graceful Shutdown

When receiving container lifecycle signals (`SIGTERM` from Docker/Kubernetes or `SIGINT` from terminal `Ctrl+C`), implement an orderly shutdown sequence:

```javascript
// backend/src/server.js
let isShuttingDown = false;

export const setupGracefulShutdown = (server) => {
  const shutdown = async (signal, exitCode = 0) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info(`Received ${signal}. Starting graceful shutdown...`);

    // 1. Force exit timeout in case connections hang
    const forceExitTimer = setTimeout(() => {
      logger.error('Forced exit: Graceful shutdown timed out (10s threshold reached)');
      process.exit(1);
    }, 10000);
    forceExitTimer.unref();

    try {
      // 2. Stop accepting new HTTP requests
      await new Promise((resolve) => server.close(resolve));
      logger.info('HTTP server closed: No new connections accepted');

      // 3. Close database connections
      await prisma.$disconnect();
      logger.info('Prisma database connection closed successfully');

      // 4. Exit cleanly
      logger.info('Graceful shutdown complete');
      process.exit(exitCode);
    } catch (err) {
      logger.error('Error occurred during graceful shutdown', { error: err.message });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('SIGINT', () => shutdown('SIGINT', 0));
};
```

---

## 6. Structured Logging & Sensitive Data Redaction

### 6.1 Structured JSON Logs
Do not use raw `console.log` for application logs. Output structured JSON lines in production for log aggregators (ELK, CloudWatch, Datadog):

```json
{"timestamp":"2026-11-19T12:00:00.123Z","level":"info","message":"User login successful","userId":"usr_123","requestId":"req_abc"}
```

### 6.2 Strict Redaction Rules
Never log:
- Passwords or password hashes
- JWT tokens (`access_token`, `refresh_token`, `authorization` headers)
- Session cookie values (`cookie`, `set-cookie`)
- Credit card numbers, CVVs
- Personal identification data (PII)

```javascript
// Redaction utility
const SENSITIVE_KEYS = new Set([
  'password',
  'passwordconfirmation',
  'token',
  'refreshtoken',
  'accesstoken',
  'authorization',
  'cookie',
  'set-cookie',
  'creditcard',
  'secret',
]);

export function sanitizeLogData(obj, depth = 0) {
  if (depth > 5 || !obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((item) => sanitizeLogData(item, depth + 1));

  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeLogData(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}
```

---

## 7. Node.js Best Practices Checklist

- [ ] Every promise chain or async call is handled with `try/catch` or `asyncHandler`.
- [ ] Centralized error handler catches errors and formats standard response envelopes.
- [ ] Operational errors use `AppError` subclasses with clear HTTP codes.
- [ ] Process monitors `unhandledRejection` and `uncaughtException`.
- [ ] Graceful shutdown hooks listen to `SIGTERM` and `SIGINT`, disconnecting Prisma and closing HTTP listener.
- [ ] Logs are structured JSON, and no sensitive credentials or tokens are printed.
- [ ] Stream large datasets and apply pagination bounds on all read queries.
