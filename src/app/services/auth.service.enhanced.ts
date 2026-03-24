import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, of, tap, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';

interface AdminLoginPayload {
  email: string;
  password: string;
}

interface AdminLoginResponse {
  token: string;
  admin: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
}

interface DecodedToken {
  userId: string;
  role: string;
  iat: number;
  exp: number;
}

/**
 * Enhanced Auth Service with:
 * - Token validation and expiration checking
 * - Logging for debugging
 * - Token refresh support (ready for implementation)
 * - Structured error handling
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly adminAuthUrl = `${environment.apiBaseUrl}/admin/auth`;
  private readonly authUrl = `${environment.apiBaseUrl}/auth`;
  private readonly tokenKey = 'admin_token';
  private readonly adminKey = 'admin_profile';

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(this.hasToken());
  isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {
    this.clearStaleDevToken();
    this.isAuthenticatedSubject.next(this.hasToken());
    this.logAuthState();
  }

  /**
   * Login with email and password
   */
  login(payload: AdminLoginPayload): Observable<AdminLoginResponse> {
    if (environment.bypassAdminAuth) {
      console.warn('[AuthService] Using bypass auth (dev mode)');
      return of(this.createDevAdminResponse(payload)).pipe(
        tap((res: AdminLoginResponse) => {
          this.storeToken(res.token);
          this.storeAdminProfile(res.admin);
          console.log('[AuthService] Dev bypass login successful');
        })
      );
    }

    console.log('[AuthService] Attempting login for:', payload.email);

    return this.http.post<unknown>(`${this.adminAuthUrl}/login`, payload).pipe(
      catchError((adminAuthError) => {
        console.warn('[AuthService] Admin auth failed, trying general auth endpoint');
        return this.http.post<unknown>(`${this.authUrl}/login`, payload);
      }),
      catchError((error) => {
        console.error('[AuthService] Login failed:', error?.error?.message || error);
        return throwError(() => error);
      }),
      map((raw) => this.normalizeLoginResponse(raw)),
      tap((res: AdminLoginResponse) => {
        this.storeToken(res.token);
        this.storeAdminProfile(res.admin);
        console.log('[AuthService] Login successful for:', res.admin.email);
        this.logTokenInfo(res.token);
      })
    );
  }

  /**
   * Logout - clear all stored auth data
   */
  logout(): void {
    console.log('[AuthService] Logging out user');
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.adminKey);
    this.isAuthenticatedSubject.next(false);
    this.router.navigate(['/admin/login']);
  }

  /**
   * Get stored JWT token
   */
  getToken(): string | null {
    const token = localStorage.getItem(this.tokenKey);
    if (!token) {
      console.debug('[AuthService] No token found in localStorage');
      return null;
    }
    return token;
  }

  /**
   * Get stored admin profile
   */
  getAdminProfile(): { _id: string; name: string; email: string; role: string } | null {
    const raw = localStorage.getItem(this.adminKey);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error('[AuthService] Failed to parse admin profile:', e);
      return null;
    }
  }

  /**
   * Check if user is authenticated
   */
  hasToken(): boolean {
    return !!localStorage.getItem(this.tokenKey);
  }

  /**
   * Check if user is admin
   */
  isAdmin(): boolean {
    const profile = this.getAdminProfile();
    return !!profile && profile.role === 'admin';
  }

  /**
   * Check if token is actually expired
   */
  isTokenExpired(): boolean {
    const token = this.getToken();
    if (!token) {
      return true;
    }

    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) {
        return true;
      }

      const expirationTime = decoded.exp * 1000; // Convert to milliseconds
      const currentTime = new Date().getTime();
      const isExpired = currentTime > expirationTime;

      if (isExpired) {
        console.warn('[AuthService] Token is expired:', {
          expiresAt: new Date(expirationTime),
          now: new Date(currentTime)
        });
      }

      return isExpired;
    } catch (e) {
      console.error('[AuthService] Error checking token expiration:', e);
      return true;
    }
  }

  /**
   * Get time until token expires (in seconds)
   */
  getTokenExpiresIn(): number {
    const token = this.getToken();
    if (!token) {
      return 0;
    }

    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) {
        return 0;
      }

      const expirationTime = decoded.exp * 1000;
      const currentTime = new Date().getTime();
      const remainingTime = Math.floor((expirationTime - currentTime) / 1000);

      return Math.max(remainingTime, 0);
    } catch (e) {
      console.error('[AuthService] Error getting token expiration:', e);
      return 0;
    }
  }

  /**
   * Decode JWT token (for debugging - doesn't verify signature)
   * WARNING: This only decodes, doesn't verify. Verification happens on backend.
   */
  private decodeToken(token: string): DecodedToken | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        console.error('[AuthService] Invalid token format');
        return null;
      }

      const decoded = JSON.parse(atob(parts[1]));
      return decoded as DecodedToken;
    } catch (e) {
      console.error('[AuthService] Failed to decode token:', e);
      return null;
    }
  }

  /**
   * Store token in localStorage
   */
  private storeToken(token: string): void {
    localStorage.setItem(this.tokenKey, token);
    console.debug('[AuthService] Token stored in localStorage');
  }

  /**
   * Store admin profile in localStorage
   */
  private storeAdminProfile(
    admin: AdminLoginResponse['admin']
  ): void {
    localStorage.setItem(this.adminKey, JSON.stringify(admin));
    console.debug('[AuthService] Admin profile stored:', admin.email);
  }

  /**
   * Log current authentication state (for debugging)
   */
  private logAuthState(): void {
    console.log('[AuthService] Current auth state:', {
      hasToken: this.hasToken(),
      isAdmin: this.isAdmin(),
      tokenExpired: this.isTokenExpired(),
      expiresIn: this.getTokenExpiresIn() + 's'
    });
  }

  /**
   * Log token information (for debugging)
   */
  private logTokenInfo(token: string): void {
    const decoded = this.decodeToken(token);
    if (decoded) {
      console.log('[AuthService] Token info:', {
        userId: decoded.userId,
        role: decoded.role,
        issuedAt: new Date(decoded.iat * 1000).toISOString(),
        expiresAt: new Date(decoded.exp * 1000).toISOString(),
        expiresInSeconds: decoded.exp - Math.floor(Date.now() / 1000)
      });
    }
  }

  /**
   * Create dev admin response for bypass auth mode
   */
  private createDevAdminResponse(payload: AdminLoginPayload): AdminLoginResponse {
    console.warn('[AuthService] Creating dev admin response (auth bypass enabled)');
    return {
      token: 'dev-admin-token',
      admin: {
        _id: 'dev-admin',
        name: payload.email || 'Local Admin',
        email: payload.email || 'admin@local.dev',
        role: 'admin'
      }
    };
  }

  /**
   * Clear stale dev tokens when switching between dev and production
   */
  private clearStaleDevToken(): void {
    if (environment.bypassAdminAuth) {
      return;
    }

    const token = localStorage.getItem(this.tokenKey);
    if (token === 'dev-admin-token') {
      console.warn('[AuthService] Clearing stale dev token');
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.adminKey);
    }
  }

  /**
   * Normalize login response from backend
   * Handles different response formats
   */
  private normalizeLoginResponse(raw: unknown): AdminLoginResponse {
    const root = this.asObject(raw);
    const data = this.asObject(root['data']);
    const user = this.asObject(data['user']);
    const admin = this.asObject(root['admin']);

    const token = this.asString(root['token']) || this.asString(data['token']) || '';
    const sourceProfile = Object.keys(user).length ? user : admin;

    if (!token) {
      console.error('[AuthService] No token in login response:', root);
      throw new Error('No token received from server');
    }

    return {
      token,
      admin: {
        _id:
          this.asString(sourceProfile['_id'] || sourceProfile['id']) ||
          this.asString(this.asObject(root['user'])['_id']) ||
          '',
        name: this.asString(sourceProfile['name']) || '',
        email: this.asString(sourceProfile['email']) || '',
        role: this.asString(sourceProfile['role']) || 'user'
      }
    };
  }

  private asObject(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  }

  private asString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }
}
