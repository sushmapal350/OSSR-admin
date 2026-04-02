# JWT + Refresh Token Implementation Spec

This frontend now expects JWT authentication with refresh flow.
Implement the backend endpoints below to complete the setup.

## Goals

- Use JWT auth for admin sessions.
- Access token expiration: set to `7d` or `30d` (configurable).
- Add refresh token mechanism.
- Store refresh tokens securely.
- Expose endpoints: `/login`, `/refresh-token`, `/logout`.
- Do not force password expiration unless configured.
- Follow security best practices.

## Recommended Token Strategy

- Access token: short or medium TTL (project requirement allows `7d` or `30d`).
- Refresh token: longer TTL (example `30d` to `90d`).
- Access token is returned in JSON response.
- Refresh token is sent and stored as an `HttpOnly` secure cookie.

## Required Environment Variables

```env
ACCESS_TOKEN_EXPIRES_IN=7d
# or 30d
REFRESH_TOKEN_EXPIRES_IN=30d
JWT_ACCESS_SECRET=<long-random-secret>
JWT_REFRESH_SECRET=<different-long-random-secret>
PASSWORD_MAX_AGE_DAYS=
# keep empty or undefined to disable automatic password expiry
```

## Endpoint Contract

### 1) POST /api/auth/login

Request body:

```json
{
  "email": "admin@test.com",
  "password": "******"
}
```

Success response (`200`):

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<access-jwt>",
    "user": {
      "id": "<user-id>",
      "name": "Admin",
      "email": "admin@test.com",
      "role": "admin"
    }
  }
}
```

Set-Cookie header for refresh token:

- `HttpOnly`
- `Secure` (true in production)
- `SameSite=Strict` (or `Lax` if required by your flow)
- `Path=/api/auth/refresh-token`
- `Max-Age=<refresh ttl seconds>`

### 2) POST /api/auth/refresh-token

- Read refresh token from `HttpOnly` cookie.
- Verify signature and token family status.
- Rotate refresh token (invalidate old token, mint new one).
- Return a new access token.

Success response (`200`):

```json
{
  "success": true,
  "message": "Token refreshed",
  "data": {
    "token": "<new-access-jwt>"
  }
}
```

Also set a new refresh cookie (rotation).

### 3) POST /api/auth/logout

- Revoke current refresh token (and optionally whole token family).
- Clear refresh token cookie.
- Return success.

Success response (`200`):

```json
{
  "success": true,
  "message": "Logged out"
}
```

## Secure Refresh Token Storage

Do not store raw refresh tokens in DB.
Store only hashed tokens, for example:

- `tokenHash` (sha256 or better)
- `userId`
- `jti`
- `expiresAt`
- `revokedAt`
- `replacedByTokenHash`
- `createdByIp` / `revokedByIp` (optional)

On refresh:

1. Verify token signature.
2. Find hash in DB.
3. Ensure not revoked/expired.
4. Revoke old token record.
5. Save new token hash.

## Password Expiration Policy

- Default: no automatic password expiration.
- Only enforce expiration if `PASSWORD_MAX_AGE_DAYS` is explicitly configured.
- If configured, reject login with a clear `password_expired` error and require password reset flow.

## Security Checklist

- Use separate secrets for access and refresh JWT.
- Never expose refresh token in JSON/body/localStorage.
- Keep refresh token in `HttpOnly` cookie only.
- Enable HTTPS in production.
- Add login rate limiting and lockout policy.
- Add CSRF defense for cookie-based refresh/logout endpoints.
- Log auth events (login, refresh, logout, revoke) with minimal sensitive data.
- Include `jti` in refresh tokens for revocation and rotation.
- Reject reused refresh tokens (token replay detection).

## Frontend Compatibility Notes

Frontend now sends `withCredentials: true` for:

- login
- refresh-token
- logout

and expects:

- Login: `data.token` (or `token` fallback)
- Refresh: `data.token` (or `token` fallback)

If backend uses different shapes, update frontend parser accordingly.
