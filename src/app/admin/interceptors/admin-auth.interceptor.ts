import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, filter, finalize, switchMap, take } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';

@Injectable()
export class AdminAuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject = new BehaviorSubject<string | null>(null);

  constructor(private authService: AuthService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (this.isAuthRequest(req)) {
      return next.handle(req);
    }

    const token = this.authService.getToken();
    if (token) {
      req = this.attachToken(req, token);
    }

    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        // In bypass mode or with dev token, don't auto-logout on 401
        if (environment.bypassAdminAuth || this.authService.getToken() === 'dev-admin-token') {
          return throwError(() => error);
        }

        if (error.status === 401 && !this.isAuthRequest(req)) {
          return this.handleUnauthorized(req, next);
        }
        return throwError(() => error);
      })
    );
  }

  private attachToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  private handleUnauthorized(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap((newToken: string) => {
          this.refreshTokenSubject.next(newToken);
          return next.handle(this.attachToken(req, newToken));
        }),
        catchError((refreshError) => {
          this.authService.logout();
          return throwError(() => refreshError);
        }),
        finalize(() => {
          this.isRefreshing = false;
        })
      );
    }

    return this.refreshTokenSubject.pipe(
      filter((token): token is string => !!token),
      take(1),
      switchMap((token) => next.handle(this.attachToken(req, token)))
    );
  }

  private isAuthRequest(req: HttpRequest<unknown>): boolean {
    return (
      req.url.includes('/auth/login') ||
      req.url.includes('/admin/auth/login') ||
      req.url.includes('/auth/refresh-token') ||
      req.url.includes('/admin/auth/refresh-token') ||
      req.url.includes('/auth/logout') ||
      req.url.includes('/admin/auth/logout')
    );
  }
}
