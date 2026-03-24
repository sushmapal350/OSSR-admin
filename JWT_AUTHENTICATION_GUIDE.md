# JWT Authentication Guide for Angular Admin Panel

## Current Setup Review

### ✅ What's Working
1. **Token Storage** - JWT stored in localStorage with key `admin_token`
2. **HTTP Interceptor** - `AdminAuthInterceptor` adds Bearer token to requests
3. **Login Flow** - AuthService normalizes login response and stores token
4. **Token Retrieval** - `getToken()` method available for interceptor

### ⚠️ Common Issues & Solutions

---

## 1. Why Token is "Invalid or Expired"

### Issue: Request has no Authorization Header
**Cause:** Token not being attached to requests
**Solution:** Verify interceptor is registered in root AppModule (✓ Already fixed)
**Debug:** Open DevTools (F12) → Network → Check request headers for `Authorization: Bearer <token>`

### Issue: Token in localStorage but not sent
**Cause:** 
- Page refresh before interceptor initializes
- Token expired (7 days by default)
**Solution:** Add token validation and refresh mechanism

### Issue: Backend says "Invalid or expired token"
**Cause:**
- Frontend token doesn't match backend secret
- Token signature doesn't verify (JWT_SECRET mismatch)
- Token actually expired

**Backend Check:**
```javascript
// Backend logs this on error - check server console for validation failures
console.error("[JWT] token verify failed:", error.message);
```

---

## 2. How to Properly Send JWT Token in Angular

### Current Implementation (Good)
```typescript
// src/app/admin/interceptors/admin-auth.interceptor.ts
intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
  const token = this.authService.getToken();
  
  if (!token) {
    return next.handle(req);
  }
  
  const authReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`  // ✓ Correct format
    }
  });
  
  return next.handle(authReq);
}
```

### What Format Backend Expects
```javascript
// Backend middleware expects this format:
// Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
const authHeader = request.headers.get("authorization");
const token = authHeader.split(" ")[1];  // Extract token after "Bearer "
```

---

## 3. How to Store & Reuse Token After Login

### Current Flow (Good)
```typescript
// 1. Login sends credentials
login(payload): Observable<AdminLoginResponse> {
  return this.http.post(url, payload).pipe(
    // 2. Response normalized
    map(raw => this.normalizeLoginResponse(raw)),
    // 3. Token stored in localStorage
    tap(res => {
      localStorage.setItem('admin_token', res.token);
      localStorage.setItem('admin_profile', JSON.stringify(res.admin));
    })
  );
}

// 4. On every request, interceptor retrieves token
getToken(): string | null {
  return localStorage.getItem('admin_token');
}

// 5. Interceptor adds to request header
Authorization: `Bearer ${this.authService.getToken()}`
```

### Best Practices
```typescript
// ✓ DO: Store structured data
localStorage.setItem('admin_token', token);
localStorage.setItem('admin_profile', JSON.stringify({ id, email, role }));

// ✓ DO: Validate before using
const token = localStorage.getItem('admin_token');
if (!token) { redirectToLogin(); }

// ✓ DO: Clear on logout
logout(): void {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_profile');
  this.router.navigate(['/admin/login']);
}

// ✗ DON'T: Store in memory only (lost on refresh)
// ✗ DON'T: put token in URL params (?token=xyz - security risk)
// ✗ DON'T: Forget to clear on logout
```

---

## 4. How to Fix Token Expiration Issues

### Issue: Token Expires in 7 Days
**Current Setting:** `JWT_EXPIRES_IN=7d` in `.env.local`

### Solution 1: Extend Token Expiration
```bash
# .env.local (Backend)
JWT_EXPIRES_IN=30d    # Change to 30 days
JWT_SECRET=your_long_secret_key_here
```

### Solution 2: Implement Token Refresh (Production)
See "Enhanced Auth Service with Refresh" section below.

### Solution 3: Handle Expiration on Frontend
When token expires, backend returns 401. Interceptor should:
1. Catch 401 response
2. Attempt token refresh
3. Retry original request
4. If refresh fails, logout user

---

## 5. How to Add HTTP Interceptor in Angular

### Current Implementation ✓
Already properly configured in `src/app/app.module.ts`:

```typescript
@NgModule({
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AdminAuthInterceptor,
      multi: true  // Important: allows multiple interceptors
    }
  ]
})
export class AppModule {}
```

### Enhanced Interceptor with Error Handling
See "Enhanced HTTP Interceptor" section below.

---

## 6. Debugging Checklist

### Step 1: Verify Token Storage
```javascript
// Open Browser DevTools Console (F12)
localStorage.getItem('admin_token')
// Should return: eyJhbGciOiJIUzI1NiIs...
```

### Step 2: Check Authorization Header
1. Open DevTools (F12)
2. Go to Network tab
3. Click any request (e.g., POST /api/jobs)
4. Look for `Authorization` header

**Expected:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Issue:** If missing, interceptor not working

### Step 3: Verify Backend Secret
```bash
# Backend debug log
echo $JWT_SECRET    # Should output: change_me_to_a_long_random_secret

# Backend server log should show token verification
[JWT] Token verified for user: 123456...
```

### Step 4: Check Token Validity
```javascript
// Decode token (for debugging only - doesn't verify signature)
const parts = token.split('.');
const payload = JSON.parse(atob(parts[1]));
console.log(payload);
// Expected: { userId: "...", role: "admin", iat: ..., exp: ... }
```

### Step 5: Check Token Expiration
```typescript
// Decode and check expiration
const parts = token.split('.');
const payload = JSON.parse(atob(parts[1]));
const expiresAt = new Date(payload.exp * 1000);
console.log('Token expires at:', expiresAt);
console.log('Is expired:', expiresAt < new Date());
```

---

## Key Code Locations

| Item | Location |
|------|----------|
| Auth Service | `src/app/services/auth.service.ts` |
| HTTP Interceptor | `src/app/admin/interceptors/admin-auth.interceptor.ts` |
| Login Component | `src/app/admin/login/admin-login.component.ts` |
| Backend Auth Middleware | `ossr-backend/src/middleware/auth.js` |
| Backend JWT Utils | `ossr-backend/src/lib/jwt.js` |
| Backend Login Endpoint | `ossr-backend/src/app/api/auth/login/route.js` |
| Backend Config | `ossr-backend/.env.local` |

---

## Common Error Messages & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "Authorization token missing" | No token in localStorage | Log in first |
| "Invalid or expired token" | Token signature doesn't match or expired | Mark login to get new token |
| "Forbidden: insufficient privileges" | User role is not 'admin' | Check backend user role |
| "User not found" | User deleted after token issued | Log out and log in again |
| Network shows no Authorization header | Interceptor not registered | Check `app.module.ts` providers |

---

## Testing JWT Flow

### Test 1: Verify Token is Stored
1. Log in with credentials
2. Open DevTools Console
3. Run: `localStorage.getItem('admin_token')`
4. Should see token string

### Test 2: Verify Authorization Header
1. Log in
2. Open DevTools Network tab
3. Try to create a job
4. Inspect the POST /api/jobs request
5. Should see `Authorization: Bearer ...` header

### Test 3: Verify Token Signature
1. Copy token from localStorage
2. Go to https://jwt.io
3. Paste token in "Encoded" box (debug only!)
4. Paste your JWT_SECRET in "secret" field
5. Should show "Signature Verified"

### Test 4: Test Expiration
1. Login and note current time
2. Change backend JWT_EXPIRES_IN to "1s" (1 second)
3. Wait 2 seconds
4. Try a request
5. Should see 401 "Token expired"

---

## Next Steps: Production Improvements

1. **Implement Token Refresh** - Request new token before expiration
2. **Use HttpOnly Cookies** - More secure than localStorage
3. **Add CSRF Protection** - Prevent cross-site attacks
4. **Rotate JWT Secret** - Periodically change secret key
5. **Add Rate Limiting** - Prevent brute force login attempts
6. **Use HTTPS Only** - Encrypt tokens in transit

See enhanced implementations below for these features.
