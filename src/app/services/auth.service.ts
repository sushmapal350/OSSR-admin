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

    return this.http.post<unknown>(`${this.adminAuthUrl}/login`, payload).pipe(
      catchError(() => this.http.post<unknown>(`${this.authUrl}/login`, payload)),
      catchError((error) => throwError(() => error)),
      map((raw) => this.normalizeLoginResponse(raw)),
      tap((res: AdminLoginResponse) => {
        localStorage.setItem(this.tokenKey, res.token);
        localStorage.setItem(this.adminKey, JSON.stringify(res.admin));
        this.isAuthenticatedSubject.next(true);
      })
    );
  }

  private createDevAdminResponse(payload: AdminLoginPayload): AdminLoginResponse {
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
    const admin = this.asObject(root['admin']);

    // Try all known token locations in the response
    const token =
      this.asString(data['token']) ||
      this.asString(root['token']) ||
      '';

    if (!token) {
      throw new Error(
        'Login succeeded but no token was returned. Check backend /api/auth/login response shape.'
      );
    }

    // Backend uses user.id (not _id) in the login response
    const sourceProfile = Object.keys(user).length ? user : admin;

    return {
      token,
      admin: {
        _id:
          this.asString(sourceProfile['_id']) ||
          this.asString(sourceProfile['id']) ||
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

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.adminKey);
    this.isAuthenticatedSubject.next(false);
    this.router.navigate(['/admin/login']);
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
    return !!profile && profile.role === 'admin';
  }
}
