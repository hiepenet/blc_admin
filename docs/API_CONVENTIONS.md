# API Conventions

## Base path
`/api/v1` is the recommended base path for a versioned API.

## Response convention
Choose and document one response envelope for the whole project. Suggested success:
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```
Suggested error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid",
    "details": []
  }
}
```
Do not expose stack traces, SQL, ORM internals, or secrets.

## HTTP status guidance
- 200: successful read/update/action with response body
- 201: resource created
- 204: successful operation with no response body
- 400: malformed or invalid request
- 401: missing/invalid authentication
- 403: authenticated but not allowed
- 404: resource not found
- 409: conflict with current state or uniqueness
- 422: semantically invalid input, if adopted consistently
- 429: rate limit exceeded
- 500: unexpected server error

## Endpoint conventions
- Use resource nouns: `/users`, `/orders`.
- Use query params for filtering, sorting, and pagination.
- Bound page size and validate sort fields.
- Document authentication, permissions, request schema, response schema, and error cases.
