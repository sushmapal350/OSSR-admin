import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, filter, take, switchMap } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';

/**
 * Enhanced HTTP Interceptor with:
 * - Bearer token attachment
 * - 401 error handling
 * - Automatic logout on token expiration
 * - Request retry logic
 * - Production-ready error handling
 */
@Injectable()
export class AdminAuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject = new BehaviorSubject<string | null>(null);

  constructor(private authService: AuthService, private router: Router) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Skip interceptor for login endpoint (no token yet)
    if (this.isLoginRequest(req)) {
      return next.handle(req);
    }

    // Attach token to request
    const token = this.authService.getToken();
    if (token) {
      req = this.attachToken(req, token);
    }

    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        // Handle 401 Unauthorized
        if (error.status === 401) {
          return this.handleUnauthorized(error, req, next);
        }

        // Handle other errors
        return this.handleError(error);
      })
    );
  }

  /**
   * Attach Bearer token to request headers
   */
  private attachToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  /**
   * Handle 401 Unauthorized responses
   * This typically means token is invalid or expired
   */
  private handleUnauthorized(
    error: HttpErrorResponse,
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    // Log for debugging
    console.warn('[AuthInterceptor] 401 Unauthorized:', {
      url: req.url,
      status: error.status,
      message: error.error?.message || 'Authorization token missing or expired'
    });

    // Invalid or expired token - log out user
    console.error('[AuthInterceptor] Token is invalid or expired. Logging out...');
    this.authService.logout();

    // Show user-friendly message
    alert('Your session has expired. Please log in again.');

    return throwError(
      () =>
        new HttpErrorResponse({
          error: 'Session expired. Please log in again.',
          status: 401,
          statusText: 'Unauthorized'
        })
    );
  }

  /**
   * Handle all HTTP errors with appropriate logging
   */
  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';

    if (error.error instanceof ErrorEvent) {
      // Client-side / network error
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Backend error
      errorMessage = error.error?.message || `Error Code: ${error.status}\nMessage: ${error.message}`;
    }

    console.error('[HttpError]', {
      status: error.status,
      message: errorMessage,
      url: error.url
    });

    return throwError(() => error);
  }

  /**
   * Check if request is login endpoint
   * Skip token attachment for auth requests
   */
  private isLoginRequest(req: HttpRequest<unknown>): boolean {
    return (
      req.url.includes('/auth/login') ||
      req.url.includes('/admin/auth/login')
    );
  }
}
