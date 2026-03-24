# JWT Authentication Quick Reference Card

## 5-Minute Authentication Overview

### How It Works (Simplified)
```
Login
  ↓
[Email + Password] → Backend verifies → Generates JWT Token
  ↓
[JWT Token] → Stored in localStorage['admin_token']
  ↓
[Every API Request] → Interceptor reads token → Adds Authorization header
  ↓
Authorization: Bearer eyJhbG...(token)...
  ↓
[Backend Middleware] → Verifies token signature → Extracts userId
  ↓
[Load User] → Check role → If "admin" → Allow request
  ↓
[Success] → 200/201 response with data
[Failure] → 401 (invalid token) or 403 (not admin)
```

---

## Token Storage & Retrieval

### After Login (Angular)
```typescript
// AuthService.login() does this:
const res = await backend.login(email, password);
// res.token = "eyJhbGciOiJIUzI1NiIs..."
// res.admin = { _id, name, email, role: "admin" }

localStorage.setItem('admin_token', res.token);
localStorage.setItem('admin_profile', JSON.stringify(res.admin));
```

### Before Each Request (HTTP Interceptor)
```typescript
// AdminAuthInterceptor.intercept() does this:
const token = localStorage.getItem('admin_token');
// token = "eyJhbGciOiJIUzI1NiIs..."

request = request.clone({
  setHeaders: {
    Authorization: `Bearer ${token}`
  }
});
// Now header is: Authorization: Bearer eyJhbGciOiJIUzI1NiIs...

next.handle(request); // Send request with header
```

---

## Common Error Scenarios

### 401: Authorization token missing
```
Cause: No token in Authorization header
Why: 
  - localStorage empty (didn't log in)
  - Interceptor not registered
  - Token not loaded before request

Fix:
  1. Log in
  2. Check localStorage.getItem('admin_token')
  3. Check app.module.ts has HTTP_INTERCEPTORS
  4. Restart Angular server
```

### 401: Invalid or expired token
```
Cause: Token signature doesn't match or expired
Why:
  - JWT_SECRET mismatch between frontend/backend
  - Token older than 7 days (JWT_EXPIRES_IN)
  - Token was modified/corrupted

Fix:
  1. Log out and log in again (get fresh token)
  2. Check .env.local JWT_SECRET unchanged
  3. Extend JWT_EXPIRES_IN if needed (.env.local)
  4. Restart backend after changing .env
```

### 403: Forbidden - insufficient privileges
```
Cause: User role is not "admin"
Why:
  - Logged in with non-admin user
  - User role not set properly in database

Fix:
  1. Log in with admin account
  2. Or update user.role = "admin" in MongoDB
  3. Log out and log in again
```

### No Authorization header in Network tab
```
Cause: Interceptor not working
Why:
  - Interceptor not registered in app.module.ts
  - LoginComponent using old endpoint
  - Browser cache issue

Fix:
  1. Verify app.module.ts has:
     const HTTP_INTERCEPTORS = [AdminAuthInterceptor]
  2. Ctrl+C then npm start (restart)
  3. DevTools → Clear All storage
  4. Log in fresh
```

---

## What Each Component Does

### 1. AuthService (src/app/services/auth.service.ts)
```typescript
login(email, password)       // → Sends to backend, stores token
logout()                     // → Clears localStorage, navigates to login
getToken()                   // → Returns token from localStorage
getAdminProfile()            // → Returns user {_id, name, email, role}
hasToken()                   // → Check if logged in
isAdmin()                    // → Check if user role is "admin"
```

### 2. HTTP Interceptor (src/app/admin/interceptors/admin-auth.interceptor.ts)
```typescript
intercept(request, handler)  // → Runs on every HTTP request
  ├─ Reads token from localStorage
  ├─ Adds Authorization: Bearer header
  └─ Sends request with header
```

### 3. App Module (src/app/app.module.ts)
```typescript
providers: [
  {
    provide: HTTP_INTERCEPTORS,
    useClass: AdminAuthInterceptor,
    multi: true
  }
]
// Registers interceptor globally for ALL requests
```

### 4. Backend Middleware (ossr-backend/src/middleware/auth.js)
```javascript
requireAuth()     // → Check if request has valid token
requireRole()     // → Check if user is "admin"

These run on every protected route:
  - GET /api/admin/jobs
  - POST /api/jobs
  - PUT /api/jobs/:id
  - DELETE /api/jobs/:id
```

### 5. Backend JWT (ossr-backend/src/lib/jwt.js)
```javascript
signToken({userId, role})    // → Creates token at login
verifyToken(token)           // → Checks token signature & expiration
// Uses JWT_SECRET from .env.local for signing/verifying
```

---

## File Structure & Paths

```
Frontend (Angular):
├─ src/app/services/auth.service.ts          ← Login/logout/token
├─ src/app/admin/interceptors/               ← HTTP interceptor
│  └─ admin-auth.interceptor.ts
├─ src/app/admin/login/                      ← Login form
│  └─ admin-login.component.ts
├─ src/app/app.module.ts                     ← Interceptor registration
└─ src/environments/environment.ts            ← API URLs

Backend (Node/Next.js):
├─ src/middleware/auth.js                    ← Token verification
├─ src/lib/jwt.js                            ← JWT sign/verify
├─ src/app/api/auth/login/route.js           ← Login endpoint
├─ src/app/api/admin/jobs/route.js           ← Admin job listing
├─ src/app/api/jobs/route.js                 ← Job CRUD
└─ .env.local                                ← JWT_SECRET, JWT_EXPIRES_IN
```

---

## Testing Checklist

### ✓ Token Storage
```javascript
localStorage.getItem('admin_token')    // Should return: eyJhbGci...
localStorage.getItem('admin_profile')  // Should return: {"_id":"...","role":"admin"}
```

### ✓ Authorization Header
```
DevTools → Network → Click any request
Headers section should show:
  Authorization: Bearer eyJhbGci...
(If missing: interceptor not working)
```

### ✓ Token Validity
```javascript
const token = localStorage.getItem('admin_token');
const payload = JSON.parse(atob(token.split('.')[1]));
console.log('Expired?', new Date() > new Date(payload.exp * 1000));
// Should be: false (not expired)
```

### ✓ API Requests
```
Jobs created successfully
Job list loads with all jobs
Edit/delete operations work
All without 401/403 errors
```

### ✓ Logout
```javascript
After logout:
localStorage.getItem('admin_token')    // Should return: null
localStorage.getItem('admin_profile')  // Should return: null
Redirected to: /admin/login
```

---

## Production Checklist

- [ ] JWT_SECRET changed from default
- [ ] JWT_EXPIRES_IN set to reasonable value (30d+)
- [ ] HTTPS enabled (never send token over HTTP)
- [ ] Interceptor handles 401 responses
- [ ] Token cleared on logout
- [ ] Session restored after browser refresh
- [ ] No JWT secrets in frontend code
- [ ] Backend validates user role
- [ ] Rate limiting on login endpoint
- [ ] Token stored securely (localStorage OK, HttpOnly cookie better)

---

## Useful Console Commands (For Debugging)

```javascript
// Check token
localStorage.getItem('admin_token')

// Check user profile
JSON.parse(localStorage.getItem('admin_profile'))

// Check token expiration
const token = localStorage.getItem('admin_token');
const payload = JSON.parse(atob(token.split('.')[1]));
new Date(payload.exp * 1000)  // Expiration datetime

// Check if token expired
const payload = JSON.parse(atob(token.split('.')[1]));
Math.floor(Date.now() / 1000) > payload.exp  // true = expired

// Clear all auth data
localStorage.removeItem('admin_token');
localStorage.removeItem('admin_profile');

// Simulate logout
localStorage.clear();
window.location.href = '/admin/login';
```

---

## Common Backend Logs (Knowing What to Look For)

When you see these in backend console, it means:

```
[Auth Middleware] Token verified for userId: 123abc...
→ ✓ Token is valid, user authenticated

[Auth Middleware] Token verification failed: Invalid signature
→ ✗ Token invalid (JWT_SECRET mismatch or corrupted)

[Auth Middleware] Token verification failed: jwt expired
→ ✗ Token expired (older than JWT_EXPIRES_IN)

[Auth Middleware] User not found
→ ✗ User deleted from database, but token still valid

[Auth Middleware] User lacks required role
→ ✗ User authenticated but not admin (role is not "admin")

[Auth Middleware] No Authorization header found
→ ✗ Frontend not sending Authorization header
→ Check: Interceptor registered? Token in localStorage?
```

---

## Quick Restart Guide

If nothing is working:

```bash
# 1. Clear browser cache
DevTools (F12) → Application → Storage → Clear All

# 2. Stop frontend and backend
Ctrl+C in both terminals

# 3. Restart backend first
cd ossr-backend
npm run dev

# 4. In new terminal, restart frontend
cd ossr-admin
npm start

# 5. Log out and log in again
Fresh login will generate fresh token

# 6. Test API call
Try to create/view jobs - should work now
```

---

## Still Not Working?

1. **Check console errors**: DevTools → Console tab
2. **Check network errors**: DevTools → Network tab → check 401/403 responses
3. **Check backend logs**: Look for [Auth Middleware] messages
4. **Try test user**: Use admin@example.com / password
5. **Check DB**: Verify user exists with role "admin"
6. **Read**: JWT_DEBUGGING_GUIDE.md for detailed troubleshooting

---

**TL;DR:**  
✓ Login stores token in localStorage  
✓ Interceptor adds token to every request header  
✓ Backend verifies token signature with JWT_SECRET  
✓ If valid, request succeeds. If invalid, returns 401.  
✓ Keep localStorage token safe - it's your session key!
