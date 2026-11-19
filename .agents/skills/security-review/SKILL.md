---
name: security-review
description: Comprehensive security audit and implementation guide covering authentication, route authorization, rate-limiting, CORS whitelisting, secure cookies, and strict input validation with Zod.
---

# Security Review & Defensive Engineering Guide

## 1. Overview & Threat Modeling Philosophy

This skill provides a systematic security framework for designing, implementing, and reviewing backend and frontend features. All code must adhere to defense-in-depth and the principle of least privilege.

### Non-Negotiable Security Rules
1. **Zero Client Trust**: Never trust client-supplied input, role parameters, user IDs, or permissions. All identity and permission assertions must be verified on the server.
2. **Never Weaken Security for Convenience**: Do not disable authentication, authorization checks, CORS restrictions, or rate limiters to make tests or demos pass.
3. **No Secrets in Bundles or Source Control**: Keep API keys, JWT secrets, and database credentials in validated environment variables.
4. **Sanitize Data Boundaries**: Parse and validate all inputs with Zod schemas at controller entry points.
5. **Safe Session Controls**: Store session and refresh tokens in `HttpOnly`, `Secure`, `SameSite` cookies or safely managed memory.

---

## 2. Authentication (AuthN) Architecture

Authentication verifies the identity of the client.

### 2.1 Password Hashing
- Use **bcryptjs** (cost factor $\ge 12$) or **Argon2id**.
- Never store or log plaintext passwords.
- Always perform constant-time comparisons using library functions (`bcrypt.compare`):

```javascript
import bcrypt from 'bcryptjs';

const BCRYPT_SALT_ROUNDS = 12;

export async function hashPassword(plainPassword) {
  return await bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(plainPassword, hash) {
  return await bcrypt.compare(plainPassword, hash);
}
```

### 2.2 Token Management & Lifecycle
- **Access Token**: Short-lived JWT (15 minutes). Contains user `id` and `role`. Signed with `JWT_SECRET`.
- **Refresh Token**: Long-lived token (7 days). Stored hashed in the PostgreSQL database with family rotation to detect replay attacks.
- **Revocation**: Provide an explicit `/api/v1/auth/logout` endpoint that invalidates the stored refresh token in the database.

### 2.3 User Enumeration Defense
- In authentication and password recovery endpoints, return generic messages that do not reveal whether an email address exists in the system:
  - "Invalid email or password." (Do NOT say "User not found" or "Password incorrect").
  - "If an account matches that email, a password reset link has been dispatched."

---

## 3. Authorization (AuthZ) on All Routes

Authorization checks whether an authenticated identity has permission to perform a requested action.

### 3.1 Authentication Middleware
Verifies the JWT token and attaches the authenticated user context to `req.user`:

```javascript
// backend/src/middlewares/auth.js
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError.js';

export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : req.cookies?.accessToken;

  if (!token) {
    return next(new UnauthorizedError('Authentication token missing or expired'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
};
```

### 3.2 Role-Based Access Control (RBAC)
Gate endpoints based on user roles:

```javascript
// backend/src/middlewares/rbac.js
import { ForbiddenError } from '../errors/AppError.js';

export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('You do not possess the required permissions to perform this action'));
    }
    next();
  };
};
```

*Example route definition:*
```javascript
router.delete(
  '/api/v1/users/:id',
  requireAuth,
  requireRole('ADMIN'),
  userController.deleteUser
);
```

### 3.3 Resource Ownership Verification
Prevent Insecure Direct Object References (IDOR). Never assume that an authenticated user can modify an ID passed in the route parameters:

```javascript
export async function updateArticle(articleId, authenticatedUser, data) {
  const article = await prisma.article.findUniqueOrThrow({ where: { id: articleId } });

  // Only the owner or an admin may update
  if (article.authorId !== authenticatedUser.id && authenticatedUser.role !== 'ADMIN') {
    throw new ForbiddenError('You can only modify articles you authored');
  }

  return await prisma.article.update({
    where: { id: articleId },
    data,
  });
}
```

---

## 4. Input Validation & Schema Enforcement with Zod

Every incoming request property (`body`, `query`, `params`) MUST be parsed and validated before touching services or database logic.

### 4.1 Reusable Validation Middleware
```javascript
// backend/src/middlewares/validate.js
import { ValidationError } from '../errors/AppError.js';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const details = result.error.errors.map((err) => ({
      field: err.path.join('.').replace(/^(body|query|params)\./, ''),
      issue: err.message,
    }));
    return next(new ValidationError('Request validation failed', details));
  }

  // Replace untrusted inputs with strictly parsed and sanitized data
  if (result.data.body) req.body = result.data.body;
  if (result.data.query) req.query = result.data.query;
  if (result.data.params) req.params = result.data.params;

  next();
};
```

### 4.2 Zod Schema Design
- Use `.strict()` on objects to reject unexpected properties and prevent **Mass Assignment** attacks.
- Enforce length limits and regex constraints:

```javascript
import { z } from 'zod';

export const RegisterUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address').max(255),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password too long')
      .regex(/[A-Z]/, 'Must include at least one uppercase letter')
      .regex(/[a-z]/, 'Must include at least one lowercase letter')
      .regex(/[0-9]/, 'Must include at least one number'),
    firstName: z.string().min(1).max(100).trim(),
    lastName: z.string().min(1).max(100).trim(),
  }).strict(),
});
```

---

## 5. Rate-Limiting & Abuse Prevention

Protect against credential stuffing, brute-force attacks, and Denial of Service (DoS) using `express-rate-limit`.

### 5.1 Sensitive Auth Endpoints Rate Limiter
Apply aggressive limits to authentication endpoints:

```javascript
import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 login/register attempts per window
  standardHeaders: true, // Return standard RateLimit headers
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
      details: [],
    },
  },
});
```

### 5.2 General API Limiter
Apply a baseline rate limiter across all `/api/` routes:
```javascript
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
});
```

---

## 6. CORS Whitelist & Origin Security

Never use `cors({ origin: '*' })` when cookies or credentials are exchanged.

```javascript
// backend/src/config/cors.js
import cors from 'cors';

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl during dev) or whitelisted origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin '${origin}' not allowed by CORS policy`));
    }
  },
  credentials: true, // Allow cookies to be sent
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  maxAge: 86400, // Cache preflight response for 24 hours
});
```

---

## 7. Cookie Security Configuration

When setting session or authentication cookies, configure all protective attributes:

```javascript
export const COOKIE_OPTIONS = {
  httpOnly: true, // Inaccessible to document.cookie (protects against XSS token theft)
  secure: process.env.NODE_ENV === 'production', // Sent only over HTTPS in production
  sameSite: 'lax', // Protects against Cross-Site Request Forgery (CSRF)
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// Setting cookie in response:
res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

// Clearing cookie on logout:
res.clearCookie('refreshToken', {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
});
```

---

## 8. HTTP Security Headers & Payload Sizing

### 8.1 Helmet Headers
Integrate `helmet` to set HTTP response security headers:
- `Content-Security-Policy` (CSP)
- `X-Frame-Options: DENY` (Clickjacking mitigation)
- `X-Content-Type-Options: nosniff` (MIME-sniffing mitigation)
- `Strict-Transport-Security` (HSTS: force HTTPS)

```javascript
import helmet from 'helmet';

app.use(helmet());
```

### 8.2 Request Size Limits
Prevent memory exhaustion attacks by constraining JSON body sizes:
```javascript
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
```

---

## 9. Security Review Checklist

Before approving any PR or marking a task complete:

- [ ] **AuthN**: Passwords hashed with bcrypt (cost $\ge 12$). No sensitive tokens stored in plain text.
- [ ] **AuthZ**: Every protected route has `requireAuth` and appropriate `requireRole` or ownership check.
- [ ] **Validation**: Controller uses Zod middleware on `body`, `query`, and `params` with `.strict()`.
- [ ] **Rate Limiting**: Sensitive endpoints (`/auth/login`, `/auth/register`) have strict rate limiters.
- [ ] **CORS**: Origin is restricted to explicit whitelist; credentials enabled only with specific origin.
- [ ] **Cookies**: Configured with `httpOnly: true`, `secure: production`, and `sameSite: 'lax'/'strict'`.
- [ ] **Logging**: Passwords, tokens, cookies, and secret keys are completely redacted from logs.
- [ ] **Headers**: `helmet()` and body size limits (`limit: '100kb'`) are enabled.
- [ ] **Error Exposure**: Stack traces and database internal error messages are omitted in production responses.
