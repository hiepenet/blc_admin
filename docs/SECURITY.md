# Security Baseline

## Authentication decisions
Document the chosen access-token and refresh/session strategy before implementation. Do not let agents invent token storage, cookie, rotation, or logout semantics.

## Required controls
- Hash passwords using Argon2id or bcrypt with an appropriate work factor.
- Validate all untrusted input server-side.
- Enforce authorization on the server for each protected action.
- Use HTTPS in deployed environments.
- Configure CORS to explicit trusted origins.
- Use secure security headers.
- Rate-limit authentication and other abuse-prone endpoints.
- Set request body size limits.
- Protect cookie-based sessions against CSRF where applicable.
- Use safe cookie flags (`HttpOnly`, `Secure`, and appropriate `SameSite`) when cookies are used.
- Avoid storing long-lived sensitive tokens in browser local storage.
- Rotate and revoke refresh credentials according to the documented session design.
- Keep secrets out of source control and frontend bundles.
- Minimize personal data collection and retention.
- Avoid leaking whether an account exists in sensitive authentication flows where appropriate.

## Agent restrictions
- Never weaken security to make a demo or test pass.
- Never hardcode credentials or create default production credentials.
- Never disable authorization checks as a shortcut.
- Ask before changing authentication architecture or handling sensitive production data.
