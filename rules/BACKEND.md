# Backend Rules — Node.js + ExpressJS

## 1. Responsibilities
- Routes define endpoints and attach middleware.
- Controllers translate HTTP requests/responses; keep them thin.
- Services implement business use cases and orchestration.
- Repositories/data-access modules isolate persistence when useful.
- Validators parse and validate untrusted input.
- Middleware handles cross-cutting HTTP concerns such as authentication, authorization, request IDs, and error handling.
- Configuration is centralized and validated at startup.

## 2. Suggested structure
```text
backend/src/
  app.js
  server.js
  config/
  modules/
    auth/
      auth.routes.js
      auth.controller.js
      auth.service.js
      auth.validator.js
    users/
      users.routes.js
      users.controller.js
      users.service.js
      users.repository.js
      users.validator.js
  middlewares/
  errors/
  utils/
  database/
```
A feature/module-based structure is preferred. Do not create empty layers or files without a real need.

## 3. HTTP and REST
- Use nouns for resource paths and HTTP methods for actions.
- Version public APIs when compatibility needs justify it, e.g. `/api/v1`.
- Use correct status codes and consistent response envelopes.
- Keep pagination, filtering, and sorting explicit and bounded.
- Do not expose internal database identifiers or fields unless part of the contract.
- Avoid business logic in route declarations.

## 4. Validation and errors
- Validate params, query, and body at the boundary using a schema validator such as Zod.
- Normalize and validate configuration/environment variables at startup.
- Use centralized error middleware.
- Distinguish validation, authentication, authorization, not-found, conflict, rate-limit, and unexpected errors.
- Log diagnostic details on the server; return safe, actionable messages to clients.
- Never return stack traces in production responses.

## 5. Business logic and persistence
- Keep business rules in services, not controllers.
- Keep database access out of frontend and avoid ad-hoc queries scattered across modules.
- Use Prisma APIs safely and understand generated SQL for complex queries.
- Use transactions for multi-step operations that must succeed or fail together.
- Add constraints in the database as well as application validation when appropriate.
- Avoid N+1 reads and unbounded queries.
- Do not use a transaction as a substitute for proper data modeling.

## 6. Middleware and authorization
- Authentication establishes identity; authorization checks whether the identity can perform the requested action.
- Enforce permissions on every protected backend endpoint.
- Do not trust role, user ID, price, ownership, or permission values supplied by the client.
- Apply rate limiting to sensitive endpoints such as login, password reset, and verification.
- Configure CORS for known origins; do not use wildcard origins with credentials.
- Use security headers and safe request-size limits.

## 7. Async and reliability
- Handle rejected promises consistently.
- Avoid unhandled promise rejections.
- Use timeouts for outbound network calls where appropriate.
- Make retry behavior bounded and safe; do not blindly retry non-idempotent operations.
- Use idempotency controls for operations that may be repeated when required by the business.
- Gracefully shut down the HTTP server and database connections.

## 8. Logging and observability
- Use structured logs with appropriate levels.
- Include request/correlation IDs where practical.
- Never log passwords, access tokens, refresh tokens, session cookies, or sensitive personal data.
- Do not use `console.log` as the only production logging strategy.

## 9. Backend tests
- Unit-test business services and validators.
- Integration-test routes and database behavior.
- Test authentication and authorization failures, not only successful requests.
- Use isolated test data and clean it up reliably.
