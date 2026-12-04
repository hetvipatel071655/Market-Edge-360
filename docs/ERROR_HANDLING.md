# Error Handling

## Standard Error Format
All errors pass through centralized Express error middleware (`server/middlewares/errorHandler.ts`) using an `AppError` hierarchy:

```json
{
  "success": false,
  "message": "Validation failed",
  "error": "Validation failed",
  "code": "VALIDATION_ERROR",
  "errors": [
    { "field": "email", "message": "Valid work email is required" }
  ]
}
```
*Note:* Both `message` and `error` are included so the existing frontend (`src/lib/api.ts`) and standard API clients both receive clear messages.

## Standard Error Codes & HTTP Statuses
- `400` `BAD_REQUEST` / `VALIDATION_ERROR` — Invalid payload or malformed URL/input
- `401` `UNAUTHORIZED` — Missing, invalid, expired, or revoked token; invalid credentials (never disclose account existence)
- `403` `FORBIDDEN` / `PLAN_LIMIT_REACHED` — Insufficient role permission, non-member tenant access, or plan entitlement reached
- `404` `NOT_FOUND` — Entity not found within the resolved tenant
- `409` `CONFLICT` — Duplicate domain, duplicate membership, or conflicting state
- `422` `UNPROCESSABLE_ENTITY` — Business rule violation (e.g., linking lead to inactive property, invalid stage transition)
- `429` `RATE_LIMITED` — Too many requests
- `500` `INTERNAL_ERROR` — Safe generic message in production; stack traces never returned to clients
