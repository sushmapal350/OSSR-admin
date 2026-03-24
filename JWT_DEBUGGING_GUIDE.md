# JWT Authentication Debugging Guide

## Quick Diagnosis

### Problem: "Authorization token missing"

#### Step 1: Check if token exists in browser
```javascript
// Open DevTools Console (F12) and run:
localStorage.getItem('admin_token')

// Expected: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
// If result is: null
//   → You haven't logged in yet
//   → Log in first, then try again
```

#### Step 2: Check if Authorization header is being sent
```
1. Open DevTools (F12)
2. Go to Network tab
3. Try to create a job or load data
4. Click on the request (e.g., POST /api/jobs)
5. Click "Headers" tab
6. Look for "Authorization" header

Expected to see:
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

If you DON'T see it:
  - HTTP Interceptor not working
  - Interceptor not registered in app.module.ts
  - Check providers array has HTTP_INTERCEPTORS
```

#### Step 3: Verify Interceptor Registration
```typescript
// File: src/app/app.module.ts
// Should have:
@NgModule({
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AdminAuthInterceptor,  // ← Check this exists
      multi: true
    }
  ]
})
```

#### Solution
```bash
# If interceptor not found, import it:
import { AdminAuthInterceptor } from './admin/interceptors/admin-auth.interceptor';

# Then add to providers array (shown above)
# Restart Angular: Ctrl+C, then: npm start
```

---

### Problem: "Invalid or expired token"

#### Step 1: Check token expiration time
```javascript
// In browser console:
const token = localStorage.getItem('admin_token');
const parts = token.split('.');
const payload = JSON.parse(atob(parts[1]));
console.log('Token expires at:', new Date(payload.exp * 1000));
console.log('Is expired:', new Date() > new Date(payload.exp * 1000));
```

#### Step 2: Check if token was modified
```bash
# Go to https://jwt.io (debug only!)
# Paste token in "Encoded" box
# Check if it decodes properly
# If it shows errors → Token was corrupted
```

#### Step 3: Verify JWT_SECRET matches
```javascript
// Backend .env.local
JWT_SECRET=change_me_to_a_long_random_secret

// Frontend (should NOT see this - only backend uses it)
// If frontend and backend have different secrets → tokens won't validate
```

#### Solution: Get Fresh Token
```bash
# Easiest fix:
1. Log out
2. Clear browser cache: DevTools → Application → Clear All
3. Log in again
4. Use the new token
```

#### Solution: Extend Token Expiration
```bash
# Backend file: ossr-backend/.env.local
JWT_EXPIRES_IN=7d      # Current: 7 days
JWT_EXPIRES_IN=30d     # Change to: 30 days
JWT_EXPIRES_IN=90d     # Or: 90 days

# Restart backend server
# Log out and log in again to get new token
```

---

### Problem: Token in localStorage, but API calls fail with 401

#### Step 1: Verify token format
```javascript
// In console:
const token = localStorage.getItem('admin_token');
console.log('Token length:', token.length);
console.log('Token starts with:', token.substring(0, 50));
console.log('Has 3 parts separated by dot:', token.split('.').length === 3);

// Expected:
// Token length: 200+ characters
// Token starts with: eyJhbGciOiJIUzI1Ni...
// Has 3 parts: true
```

#### Step 2: Check Authorization header format
```
Expected: Authorization: Bearer <token>

WRONG formats (these won't work):
  ❌ Authorization: Bearer<token>  (missing space)
  ❌ Authorization: <token>  (missing Bearer)
  ❌ Authorization: JWT <token>  (wrong prefix)
  ❌ X-Access-Token: <token>  (wrong header name)
```

#### Step 3: Verify token actually works
```javascript
// Simulate what backend does:
const token = localStorage.getItem('admin_token');
const parts = token.split('.');
const payload = JSON.parse(atob(parts[1]));

console.log('Token payload:', payload);
// Expected: { userId: "...", role: "admin", iat, exp }

// Check expiration
const now = Math.floor(Date.now() / 1000);
console.log('Token expired?', now > payload.exp);
// Expected: false (if true, token is actually expired)
```

#### Solution: Check backend logs
```bash
# Backend should print JWT verification details
# Look in server terminal for:
  [Auth Middleware] Token verified for userId: ...
  OR
  [Auth Middleware] Token verification failed: ...

# If you see "Token verification failed":
#   - Check JWT_SECRET in .env.local
#   - Check token wasn't modified
#   - Try fresh login
```

---

### Problem: "Forbidden: insufficient privileges"

#### Diagnosis
```
This means:
- Token is VALID ✓
- User is AUTHENTICATED ✓
- But user is NOT an ADMIN ❌
```

#### Step 1: Check user role
```javascript
// In console:
const profile = JSON.parse(localStorage.getItem('admin_profile'));
console.log('User role:', profile.role);
// Expected: "admin"
// If it's something else → user is not admin
```

#### Step 2: Check database
```javascript
// Backend MongoDB check
// Use MongoDB compass or mongosh:
db.users.findOne({ email: "your@email.com" });

// Look for: { role: "admin" }
// If role is "user" or something else → must change it
```

#### Solution
```bash
# Option 1: Use an admin account
# Make sure you logged in with admin credentials

# Option 2: Change user role in database
db.users.updateOne(
  { email: "your@email.com" },
  { $set: { role: "admin" } }
);

# Option 3: Create new admin user
# Use MongoDB admin panel or API
```

---

### Problem: Can't see Authorization header in Network tab

#### Check 1: Is the request being made at all?
```
1. Open DevTools Network tab
2. Make sure "XHR" filter is selected
3. Try to create a job
4. Do you see the request in Network tab?

If NO:
  - JavaScript error blocking request
  - Form validation preventing submission
  - Check Console tab for errors
```

#### Check 2: Is the correct endpoint being called?
```
Expected endpoints:
  POST /api/jobs          (create job)
  GET /api/admin/jobs     (list jobs)
  PUT /api/jobs/:id       (update job)
  DELETE /api/jobs/:id    (delete job)

Check Network tab shows correct URL
```

#### Check 3: Is the header present but hidden?
```
DevTools sometimes hides headers. Try:
1. Click the request
2. Scroll down in request headers
3. Look for "Authorization" header
4. It might be condensed - expand the section
```

#### Solution
```bash
# If headers still not showing, restart everything:
1. Close Chrome DevTools
2. Close Angular dev server (Ctrl+C)
3. Clear browser cache:
   - DevTools → Application → Storage → Clear All
4. Restart: npm start
5. Log out and log in again
6. Reopen DevTools and check Network tab
```

---

## Step-by-Step Testing Procedure

### Test 1: Login Flow ✓
```bash
# 1. Clear everything
rm -r node_modules/.cache  # or use DevTools Clear All
# OR manually:
localStorage.clear()

# 2. Log out if logged in
Click "Logout" in UI

# 3. Log in with valid credentials
Enter email and password
Click Login

# 4. Expected result:
✓ Redirected to dashboard
✓ No authentication errors
✓ localStorage shows token
```

### Test 2: Token Storage ✓
```javascript
// After login, in console:
localStorage.getItem('admin_token')
// Should return: eyJhbGciOiJIUzI1Ni...

localStorage.getItem('admin_profile')
// Should return: {"_id":"...","name":"...","email":"...","role":"admin"}

localStorage.length >= 2  // At least 2 items stored
```

### Test 3: Authorization Header ✓
```
1. Stay logged in
2. Open DevTools Network tab
3. Go to Jobs page
   - Should fetch jobs list automatically
4. In Network tab, find the GET /api/admin/jobs request
5. Click it and go to Headers
6. Look for: Authorization: Bearer eyJhbGciOiJIUzI1Ni...

Expected: Header is present
Issue: If missing, interceptor not working
```

### Test 4: Create Job ✓
```
1. Fill job form:
   - Title: "Test Job"
   - Company: "Test Company"
   - Location: "Delhi"
   - Category: "Tech"
   - Experience: "Mid"
   - Salary: "50000"
   - Description: "This is a test job description"

2. Click "Create Job"

3. Check Network tab:
   - Should see: POST /api/jobs
   - Headers should include: Authorization: Bearer ...
   - Response should be: 201 Created (or 200 OK)
   - Body should contain created job

Expected: Job created successfully
Issue check:
   - 401 → Token missing or invalid
   - 403 → User not admin
   - 400 → Missing required fields
```

### Test 5: Token Refresh (Optional Advanced)
```javascript
// Check when token expires:
const token = localStorage.getItem('admin_token');
const parts = token.split('.');
const payload = JSON.parse(atob(parts[1]));
const expiresAt = new Date(payload.exp * 1000);
console.log('Token expires at:', expiresAt);

// Wait for it to expire, then try to use the app
// Expected: See "Invalid or expired token" message
// User should be logged out
```

---

## Backend Logs to Check

### Enable Backend Debug Logs

```bash
# File: ossr-backend/src/middleware/auth.js
# Look for these patterns. They print on every auth attempt:

[Auth Middleware] Token extracted from header
  → Token was found in Authorization header

[Auth Middleware] Token verified for userId: 123456...
  → Token signature verified successfully ✓

[Auth Middleware] Token verification failed: ...
  → Token invalid/expired ✗

[Auth Middleware] User found: admin@example.com
  → User loaded from database ✓

[Auth Middleware] User not found
  → User was deleted from database ✗

[Auth Middleware] Role check passed for user: ...
  → User has required admin role ✓

[Auth Middleware] User lacks required role
  → User is not admin ✗
```

### Server Terminal Output
```
When you start backend:
cd ossr-backend
npm run dev

What you should see:
✓ Server running on port 3000
✓ MongoDB connected
✓ No JWT_SECRET errors

When API call is made:
✓ [Auth Middleware] Token verified for userId: 123abc...
✓ [Job] Job created successfully

If you see errors:
❌ [Auth Middleware] No Authorization header found
   → Frontend not sending header, check interceptor
   
❌ [Auth Middleware] Token verification failed: Invalid signature
   → JWT_SECRET mismatch or token corrupted
   
❌ [Auth Middleware] User not found
   → User deleted or invalid userId in token
```

---

## Common Mistakes & Fixes

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Forgot to log in | All API calls return 401 | Click login, enter credentials |
| Token expired | "Invalid or expired token" after 7 days | Log out and log in again |
| Interceptor not registered | No Authorization header in requests | Add HTTP_INTERCEPTORS to app.module.ts providers |
| JWT_SECRET changed | "Invalid or expired token" after backend restart | Use same secret in backend, regenerate token |
| User role is not "admin" | "Forbidden: insufficient privileges" | Change user role in MongoDB to "admin" |
| localStorage cleared | No token on page refresh | Log in again |
| Browser in private mode | Token not persisting | Switch to normal mode or use sessionStorage |
| Token has dot typo | Token decode fails | Check localStorage hasn't been modified |

---

## Debug Mode: Enable Console Logging

### Frontend
```typescript
// In src/app/admin/interceptors/admin-auth.interceptor.ts
// Change to enhanced version with logging:
// Use: admin-auth.interceptor.enhanced.ts instead

// Or add this temporarily for debugging:
intercept(req, next) {
  console.log('[Interceptor] Processing request:', req.url);
  const token = this.authService.getToken();
  console.log('[Interceptor] Token found:', !!token);
  if (token) {
    console.log('[Interceptor] Attaching token to headers');
  }
  return next.handle(req);
}
```

### Backend
```javascript
// Add logging to ossr-backend/src/middleware/auth.js
console.log('[Auth] Request Authorization header:', authHeader);
console.log('[Auth] Token extracted:', token ? 'Yes' : 'No');
console.log('[Auth] Verifying token...');

// Then observe logs in server terminal while making API calls
```

---

## final Checklist Before Production

- [ ] Token generated and stored in localStorage ✓
- [ ] Authorization header sent in all requests ✓
- [ ] Backend successfully verifies token signature ✓
- [ ] User role is "admin" in database ✓
- [ ] JWT_SECRET set in backend .env.local ✓
- [ ] Interceptor registered in app.module.ts ✓
- [ ] Token expiration set appropriately (7+ days) ✓
- [ ] Logout clears all auth data ✓
- [ ] Session restored after page refresh ✓
- [ ] No console errors during auth flow ✓
- [ ] API calls work with Authorization header ✓
- [ ] Jobs create/read/update/delete work ✓

---

## Need More Help?

**Common URLs while debugging:**
- Frontend: http://localhost:4200/admin/jobs
- Backend: http://localhost:3000/api/admin/jobs
- DevTools: F12 or Right-click → Inspect
- Network: DevTools → Network tab
- Console: DevTools → Console tab
- localStorage: DevTools → Application → Storage → Local storage

**Check these files:**
- Frontend auth: `src/app/services/auth.service.ts`
- Frontend interceptor: `src/app/admin/interceptors/admin-auth.interceptor.ts`
- Backend middleware: `ossr-backend/src/middleware/auth.js`
- Backend config: `ossr-backend/.env.local`
- Backend JWT: `ossr-backend/src/lib/jwt.js`
