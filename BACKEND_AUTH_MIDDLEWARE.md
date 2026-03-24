/**
 * Backend Authentication Middleware
 * Handles JWT token verification and role-based access control
 * 
 * Usage:
 *   import { requireAuth, requireRole } from "@/middleware/auth";
 *   
 *   // In route handler:
 *   const authResult = await requireAuth(request);
 *   if (authResult.error) return authResult.error;
 *   
 *   const roleResult = await requireRole(request, ["admin"]);
 *   if (roleResult.error) return roleResult.error;
 */

import User from "@/models/User";
import { connectDB } from "@/lib/db";
import { verifyToken } from "@/lib/jwt";
import { errorResponse } from "@/lib/apiResponse";

/**
 * Extract Bearer token from Authorization header
 * 
 * Expected format: Authorization: Bearer <token>
 * 
 * @returns {string|null} - Extracted token or null if not found/invalid format
 */
function getBearerToken(request) {
  const authHeader = request.headers.get("authorization");
  
  if (!authHeader) {
    console.warn("[Auth Middleware] No Authorization header found");
    return null;
  }
  
  if (!authHeader.startsWith("Bearer ")) {
    console.warn("[Auth Middleware] Authorization header doesn't start with 'Bearer '");
    console.warn("[Auth Middleware] Received:", authHeader.substring(0, 50));
    return null;
  }
  
  const token = authHeader.split(" ")[1];
  console.debug("[Auth Middleware] Token extracted from header");
  
  return token;
}

/**
 * Generic authentication middleware
 * Verifies JWT token and loads user from database
 * 
 * @returns {Promise<{
 *   user: UserDocument,
 *   error?: Response
 * }>}
 * 
 * Example successful response:
 * {
 *   user: {
 *     _id: "123456...",
 *     name: "John Admin",
 *     email: "admin@example.com",
 *     role: "admin"
 *   }
 * }
 * 
 * Example error response:
 * {
 *   error: Response with status 401 and message
 * }
 */
export async function requireAuth(request) {
  try {
    // 1. Extract token from Authorization header
    const token = getBearerToken(request);

    if (!token) {
      console.warn("[Auth Middleware] Authorization token missing");
      return {
        error: errorResponse("Authorization token missing", 401)
      };
    }

    console.debug("[Auth Middleware] Attempting to verify token");

    // 2. Verify JWT signature and expiration
    let decoded;
    try {
      decoded = verifyToken(token);
      console.log("[Auth Middleware] Token verified for userId:", decoded.userId);
    } catch (jwtError) {
      console.error("[Auth Middleware] Token verification failed:", jwtError.message);
      
      // Provide specific error message based on JWT error type
      let errorMessage = "Invalid or expired token";
      if (jwtError.name === "TokenExpiredError") {
        errorMessage = "Token has expired. Please log in again.";
      } else if (jwtError.name === "JsonWebTokenError") {
        errorMessage = "Invalid token signature";
      }
      
      return {
        error: errorResponse(errorMessage, 401)
      };
    }

    // 3. Connect to database
    try {
      await connectDB();
    } catch (dbError) {
      console.error("[Auth Middleware] Database connection failed:", dbError.message);
      return {
        error: errorResponse("Database unavailable", 503)
      };
    }

    // 4. Load user from database
    const user = await User.findById(decoded.userId).select("-password");
    
    if (!user) {
      console.error("[Auth Middleware] User not found for ID:", decoded.userId);
      return {
        error: errorResponse("User not found", 401)
      };
    }

    console.log("[Auth Middleware] Authentication successful for:", user.email);
    
    return { user };
  } catch (error) {
    console.error("[Auth Middleware] Unexpected error:", error);
    return {
      error: errorResponse(error.message || "Authentication failed", 500)
    };
  }
}

/**
 * Role-based access control middleware
 * Verifies JWT token AND checks if user has required role(s)
 * 
 * @param {Request} request - Express request object
 * @param {string[]} roles - Array of allowed roles (e.g., ["admin", "moderator"])
 * 
 * @returns {Promise<{
 *   user: UserDocument,
 *   error?: Response
 * }>}
 * 
 * Example:
 *   const result = await requireRole(request, ["admin"]);
 *   if (result.error) return result.error;
 *   console.log(result.user); // User with admin role
 */
export async function requireRole(request, roles = []) {
  // First, authenticate the request
  const authResult = await requireAuth(request);
  
  if (authResult.error) {
    return authResult;
  }

  const user = authResult.user;

  // Check if user has required role
  if (roles.length > 0 && !roles.includes(user.role)) {
    console.warn("[Auth Middleware] User lacks required role:", {
      userRole: user.role,
      requiredRoles: roles,
      userEmail: user.email
    });
    
    return {
      error: errorResponse(
        `Forbidden: insufficient privileges. Required role: ${roles.join(", ")}`,
        403
      )
    };
  }

  console.log("[Auth Middleware] Role check passed for user:", user.email, "role:", user.role);
  
  return authResult;
}

/**
 * DEBUGGING CHECKLIST
 * 
 * If you see "Authorization token missing":
 * [ ] 1. Check browser DevTools: localStorage.getItem('admin_token')
 * [ ] 2. Check DevTools Network tab for `Authorization` header
 * [ ] 3. Verify interceptor is registered in app.module.ts
 * [ ] 4. Restart Angular dev server
 * 
 * If you see "Invalid or expired token":
 * [ ] 1. Check if token actually exists: localStorage.getItem('admin_token')
 * [ ] 2. Check token expiration: Backend logs should show "TokenExpiredError"
 * [ ] 3. Verify JWT_SECRET matches between frontend and backend (stored in .env.local)
 * [ ] 4. Check if token was corrupted/modified
 * [ ] 5. Try logging in again to get a fresh token
 * 
 * If you see "User not found":
 * [ ] 1. Token is valid but user was deleted from database
 * [ ] 2. User ID in token doesn't match any user in database
 * [ ] 3. Check MongoDB connection
 * 
 * If you see "Forbidden: insufficient privileges":
 * [ ] 1. User is authenticated but NOT an admin
 * [ ] 2. Check user document in MongoDB - user.role should be "admin"
 * [ ] 3. Use admin account to log in
 * 
 * LOCAL TESTING:
 * 1. Check backend console for debug logs:
 *    - [Auth Middleware] Token verified for userId: ...
 *    - [Auth Middleware] Authentication successful for: ...
 * 
 * 2. Check frontend console for interceptor logs:
 *    - [AuthService] Login successful for: ...
 *    - [AuthService] Token stored in localStorage
 * 
 * 3. Monitor Network tab:
 *    - All requests should have "Authorization: Bearer ..." header
 *    - Check response status: 200/201 (success) or 401 (auth failed)
 */
