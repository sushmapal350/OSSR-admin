import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';

interface AdminLoginPayload {
  identifier: string;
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

interface RefreshTokenResponse {
  token: string;
}

interface DecodedToken {
  userId?: string;
  id?: string;
  sub?: string;
  role?: string;
  email?: string;
  name?: string;
  iat?: number;
  exp?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly adminAuthUrl = `${environment.apiBaseUrl}/admin/auth`;
  private readonly authUrl = `${environment.apiBaseUrl}/auth`;
  private readonly refreshPath = '/refresh-token';
  private readonly logoutPath = '/logout';
  private readonly tokenKey = 'admin_token';
  private readonly adminKey = 'admin_profile';

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(this.hasToken());
  isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {
    this.clearStaleDevToken();
    this.isAuthenticatedSubject.next(this.hasToken());
  }

  login(payload: AdminLoginPayload): Observable<AdminLoginResponse> {
    if (environment.bypassAdminAuth) {
      return of(this.createDevAdminResponse(payload)).pipe(
        tap((res: AdminLoginResponse) => {
          localStorage.setItem(this.tokenKey, res.token);
          localStorage.setItem(this.adminKey, JSON.stringify(res.admin));
          this.isAuthenticatedSubject.next(true);
        })
      );
    }

    const identifier = payload.identifier.trim();
    const loginPayload: Record<string, string> = {
      identifier,
      password: payload.password
    };
    if (identifier.includes('@')) {
      loginPayload['email'] = identifier;
    } else {
      loginPayload['username'] = identifier;
    }

    return this.http.post<unknown>(`${this.authUrl}/login`, loginPayload, { withCredentials: true })
      .pipe(
        catchError((error) => {
          if (this.shouldUseLocalDevFallback(error)) {
            const devRes = this.createDevAdminResponse(payload);
            localStorage.setItem(this.tokenKey, devRes.token);
            localStorage.setItem(this.adminKey, JSON.stringify(devRes.admin));
            this.isAuthenticatedSubject.next(true);
            return of(devRes);
          }

          return throwError(() => error);
        }),
        map((raw) => this.normalizeLoginResponse(raw)),
        tap((res: AdminLoginResponse) => {
          localStorage.setItem(this.tokenKey, res.token);
          localStorage.setItem(this.adminKey, JSON.stringify(res.admin));
          this.isAuthenticatedSubject.next(true);
        })
      );
  }

  refreshToken(): Observable<string> {
    if (environment.bypassAdminAuth) {
      return of('dev-admin-token').pipe(
        tap((token) => {
          localStorage.setItem(this.tokenKey, token);
          this.isAuthenticatedSubject.next(true);
        })
      );
    }

    return this.http
      .post<unknown>(`${this.adminAuthUrl}${this.refreshPath}`, {}, { withCredentials: true })
      .pipe(
        catchError(() =>
          this.http.post<unknown>(`${this.authUrl}${this.refreshPath}`, {}, { withCredentials: true })
        ),
        map((raw) => this.normalizeRefreshResponse(raw)),
        tap((res) => {
          localStorage.setItem(this.tokenKey, res.token);
          this.isAuthenticatedSubject.next(true);
        }),
        map((res) => res.token)
      );
  }

  private createDevAdminResponse(payload: AdminLoginPayload): AdminLoginResponse {
    return {
      token: 'dev-admin-token',
      admin: {
        _id: 'dev-admin',
        name: payload.identifier || 'Local Admin',
        email: payload.identifier || 'admin@local.dev',
        role: 'admin'
      }
    };
  }

  private clearStaleDevToken(): void {
    if (environment.bypassAdminAuth) {
      return;
    }

    const token = localStorage.getItem(this.tokenKey);
    if (token === 'dev-admin-token') {
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.adminKey);
    }
  }

  private normalizeLoginResponse(raw: unknown): AdminLoginResponse {
    const root = this.asObject(raw);
    const data = this.asObject(root['data']);
    // Backend: { success, message, data: { token, user } }
    const user = this.asObject(data['user']);
    const dataAdmin = this.asObject(data['admin']);
    const rootUser = this.asObject(root['user']);
    const admin = this.asObject(root['admin']);

    // Try all known token locations in the response
    const token =
      this.asString(data['token']) ||
      this.asString(data['accessToken']) ||
      this.asString(root['token']) ||
      this.asString(root['accessToken']) ||
      '';

    if (!token) {
      throw new Error(
        'Login succeeded but no token was returned. Check backend /api/auth/login response shape.'
      );
    }

    const decoded = this.decodeToken(token);

    // Backend uses user.id (not _id) in the login response
    const sourceProfile =
      (Object.keys(user).length && user) ||
      (Object.keys(dataAdmin).length && dataAdmin) ||
      (Object.keys(admin).length && admin) ||
      rootUser;

    return {
      token,
      admin: {
        _id:
          this.asString(sourceProfile['_id']) ||
          this.asString(sourceProfile['id']) ||
          this.asString(decoded?.userId) ||
          this.asString(decoded?.id) ||
          this.asString(decoded?.sub) ||
          '',
        name: this.asString(sourceProfile['name']) || this.asString(decoded?.name) || '',
        email: this.asString(sourceProfile['email']) || this.asString(decoded?.email) || '',
        role: this.asString(sourceProfile['role']) || this.asString(decoded?.role) || 'user'
      }
    };
  }

  private asObject(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  }

  private asString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  logout(): void {
    if (!environment.bypassAdminAuth) {
      this.callLogoutEndpoint().subscribe({
        next: () => this.clearSessionAndRedirect(),
        error: () => this.clearSessionAndRedirect()
      });
      return;
    }

    this.clearSessionAndRedirect();
  }

  clearSession(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.adminKey);
    this.isAuthenticatedSubject.next(false);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  getAdminProfile(): { _id: string; name: string; email: string; role: string } | null {
    const raw = localStorage.getItem(this.adminKey);
    return raw ? JSON.parse(raw) : null;
  }

  hasToken(): boolean {
    return !!localStorage.getItem(this.tokenKey);
  }

  isAdmin(): boolean {
    const profile = this.getAdminProfile();
    if (profile?.role === 'admin') {
      return true;
    }

    const decoded = this.decodeToken(this.getToken());
    return decoded?.role === 'admin';
  }

  private callLogoutEndpoint(): Observable<unknown> {
    return this.http
      .post(`${this.adminAuthUrl}${this.logoutPath}`, {}, { withCredentials: true })
      .pipe(
        catchError(() =>
          this.http.post(`${this.authUrl}${this.logoutPath}`, {}, { withCredentials: true })
        )
      );
  }

  private clearSessionAndRedirect(): void {
    this.clearSession();
    this.router.navigate(['/admin/login']);
  }

  private normalizeRefreshResponse(raw: unknown): RefreshTokenResponse {
    const root = this.asObject(raw);
    const data = this.asObject(root['data']);

    const token = this.asString(data['token']) || this.asString(root['token']) || '';

    if (!token) {
      throw new Error(
        'Refresh succeeded but no token was returned. Check backend /refresh-token response shape.'
      );
    }

    return { token };
  }

  private shouldUseLocalDevFallback(error: unknown): boolean {
    if (environment.production) {
      return false;
    }

    const status = this.asObject(error)['status'];
    if (typeof status !== 'number') {
      return true;
    }

    return status === 0;
  }

  private decodeToken(token: string | null): DecodedToken | null {
    if (!token) {
      return null;
    }

    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
      return JSON.parse(atob(padded)) as DecodedToken;
    } catch {
      return null;
    }
  }
}
