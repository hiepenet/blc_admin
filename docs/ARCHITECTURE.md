# Architecture

## High-level request flow
1. React page/component invokes a feature API function.
2. API client sends an HTTP request to Express.
3. Express middleware handles request context, authentication, and authorization.
4. Route dispatches to a controller.
5. Controller validates/uses parsed input and calls a service.
6. Service applies business rules and calls persistence modules/Prisma.
7. PostgreSQL enforces data integrity and stores the data.
8. The server returns a consistent response; the frontend renders the resulting state.

## Dependency direction
- UI -> feature hooks/API client -> backend API.
- Backend routes -> controllers -> services -> persistence.
- Lower-level modules must not import higher-level UI or HTTP modules.
- Avoid circular dependencies.

## Architecture principles
- Modular monolith first. Do not introduce microservices without a concrete scaling, ownership, or deployment reason.
- Keep domain logic independent from Express request/response objects.
- Keep database-specific details out of React.
- Use explicit contracts at system boundaries.
- Prefer boring, well-understood solutions over unnecessary complexity.

## Diagrams
Add context, container, component, and deployment diagrams as the product scope becomes clear.
