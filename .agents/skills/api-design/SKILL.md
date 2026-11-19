---
name: api-design
description: REST API design standards, versioning conventions (/api/v1), standardized success/error response envelopes, HTTP status codes, query filtering, pagination, and controller-service separation.
---

# REST API Design & Specification Standards

## 1. Overview & Core Philosophy

This skill defines the contract and architectural standards for RESTful APIs across the application. All public and internal APIs must be predictable, secure, and follow standard HTTP semantics.

### Core Principles
- **Resource-Oriented URIs**: Use plural nouns representing resources; use HTTP verbs to denote operations.
- **Strict Versioning**: Prefix all business endpoints with `/api/v1`.
- **Consistent Response Envelopes**: Every API response must conform to a standardized JSON schema for both success and error outcomes.
- **Accurate HTTP Status Codes**: Status codes must reflect the true technical and semantic result of the request.
- **Bounded Inputs**: All queries supporting lists must enforce bounds on pagination, filtering, and sorting to protect database performance.

---

## 2. URI & Routing Conventions

### 2.1 Base Path & Versioning
All API routes are grouped under the versioned prefix `/api/v1`:
```text
https://api.example.com/api/v1/<resource>
```
*Health and readiness probes:*
- `GET /api/v1/health` — returns server health and uptime status.

### 2.2 Resource Naming Rules
- Use lowercase, plural nouns:
  - `/api/v1/users` (Good)
  - `/api/v1/user` (Bad)
  - `/api/v1/getUsers` (Bad — never use verbs in URIs)
- Sub-resources represent hierarchical or relational domain concepts:
  - `GET /api/v1/users/:userId/orders` (Orders belonging to a user)
  - `POST /api/v1/articles/:articleId/comments` (Create a comment on an article)
- Custom RPC-style actions (when standard CRUD verbs do not fit):
  - Prefer `POST` or `PATCH` on a specific resource sub-path:
  - `POST /api/v1/orders/:orderId/cancel`
  - `POST /api/v1/auth/reset-password`

### 2.3 HTTP Verb Mapping
| Verb | Usage | Idempotent | Body Allowed | Expected Success Status |
|------|-------|------------|--------------|-------------------------|
| **GET** | Read resource or collection | Yes | No | 200 OK |
| **POST** | Create resource or execute non-idempotent action | No | Yes | 201 Created or 200 OK |
| **PUT** | Completely replace an existing resource | Yes | Yes | 200 OK |
| **PATCH** | Partially update fields of an existing resource | Yes | Yes | 200 OK |
| **DELETE** | Remove a resource | Yes | Optional | 200 OK or 204 No Content |

---

## 3. Response Envelopes

Every JSON response returned by the server MUST wrap its payload in one of two envelopes:

### 3.1 Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```
- `success`: Always boolean `true`.
- `data`: The primary resource object or array of resources.
- `meta`: (Optional for single items; mandatory for paginated lists) Holds contextual metadata such as pagination information.

*Example — Paginated collection:*
```json
{
  "success": true,
  "data": [
    {
      "id": "c7b3d88b-1e24-4f51-b856-11f8b1a8d01a",
      "name": "Acme Admin Dashboard",
      "status": "ACTIVE",
      "createdAt": "2026-11-19T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```

*Example — Single resource:*
```json
{
  "success": true,
  "data": {
    "id": "c7b3d88b-1e24-4f51-b856-11f8b1a8d01a",
    "email": "user@example.com",
    "role": "ADMIN"
  }
}
```

### 3.2 Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE_STRING",
    "message": "Human-readable explanation for clients",
    "details": []
  }
}
```
- `success`: Always boolean `false`.
- `error.code`: Machine-readable, uppercase alphanumeric snake_case string (e.g. `VALIDATION_ERROR`, `UNAUTHORIZED`, `RESOURCE_NOT_FOUND`).
- `error.message`: Safe, client-friendly explanation.
- `error.details`: Array of specific field-level errors or granular violation details.

*Example — Validation failure (HTTP 422):*
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted payload is invalid",
    "details": [
      {
        "field": "email",
        "issue": "Invalid email address format"
      },
      {
        "field": "password",
        "issue": "Password must contain at least 8 characters"
      }
    ]
  }
}
```

---

## 4. HTTP Status Code Guidelines

Adhere strictly to standard status codes. Never return `200 OK` with an error message in the payload:

- **200 OK**: Request succeeded. Response body contains requested data or updated resource.
- **201 Created**: Resource successfully created. Return the created resource in `data`.
- **204 No Content**: Action succeeded with no body to return (e.g., successful `DELETE` or empty ack).
- **400 Bad Request**: Malformed JSON syntax, unparseable payload, or missing headers.
- **401 Unauthorized**: Authentication missing, invalid token, or expired session.
- **403 Forbidden**: Authenticated caller lacks necessary permissions or role to access the resource.
- **404 Not Found**: Resource requested does not exist at the target URI.
- **409 Conflict**: Request conflicts with current database state (e.g., unique key violation, conflicting update version).
- **422 Unprocessable Entity**: Semantic/schema validation error (e.g., failed Zod schema checks).
- **429 Too Many Requests**: Client exceeded rate limits.
- **500 Internal Server Error**: Unexpected exception or unhandled crash. (Never expose database internals or stack traces in the response body).

---

## 5. Query Parameters: Pagination, Filtering & Sorting

### 5.1 Pagination
List endpoints must enforce pagination to prevent unbounded memory usage and database overload:
- Default parameters: `page=1`, `limit=20`.
- Upper bound: Always clamp maximum `limit` to prevent denial of service (e.g., `Math.min(limit, 100)`).

```text
GET /api/v1/users?page=2&limit=25
```

### 5.2 Sorting
- Use `sortBy` for column name and `sortOrder` for direction (`asc` or `desc`):
```text
GET /api/v1/orders?sortBy=createdAt&sortOrder=desc
```
- Whitelist allowed sort fields in your validator to prevent injection or invalid queries:
```javascript
const AllowedSortFields = ['createdAt', 'updatedAt', 'name', 'status'];
```

### 5.3 Filtering
- Use explicit, named query keys rather than raw SQL or open JSON filters:
```text
GET /api/v1/products?category=electronics&status=in_stock&minPrice=50
```

---

## 6. Architectural Layers: Controller vs. Service

Keep HTTP concerns separated from business operations:

```
[HTTP Request]
      │
      ▼
[Routes]        ──> Attach path, middleware (Auth, RateLimit, Zod Validator)
      │
      ▼
[Controllers]   ──> Extract params/body, call Service, wrap response in Envelope
      │
      ▼
[Services]      ──> Execute business logic, manage atomic transactions, validate invariants
      │
      ▼
[Data/Prisma]   ──> Query PostgreSQL via Prisma Client
```

### 6.1 Thin Controller Pattern
```javascript
// backend/src/modules/users/users.controller.js
import * as usersService from './users.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, status, sortBy, sortOrder } = req.query;

  const result = await usersService.getUsers({
    page: Number(page) || 1,
    limit: Math.min(Number(limit) || 20, 100),
    status,
    sortBy: sortBy || 'createdAt',
    sortOrder: sortOrder || 'desc',
  });

  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
});
```

### 6.2 Service Responsibilities
The service function must:
- Never access `req` or `res` Express objects directly.
- Throw typed domain errors (`AppError`, `NotFoundError`, `ConflictError`).
- Orchestrate database calls through Prisma with appropriate transactions when updating multiple entities.

---

## 7. API Design Checklist

- [ ] Route path uses `/api/v1` prefix and plural nouns.
- [ ] Appropriate HTTP verb is used for the requested action.
- [ ] Success responses return `{ success: true, data: ..., meta: ... }`.
- [ ] Error responses return `{ success: false, error: { code, message, details } }`.
- [ ] Accurate HTTP status codes are assigned (401 vs 403, 404, 409, 422).
- [ ] List endpoints enforce bounded pagination (`max limit <= 100`).
- [ ] Controllers are thin; business logic is encapsulated in services.
- [ ] No internal database IDs (like internal autoincrements when UUID is public) or sensitive fields (password hashes) are leaked in `data`.
