import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { PaginatedResponse } from '../models/job.model';
import { User, UserRoleUpdate } from '../models/user.model';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly baseUrl = '/api/admin/users';

  constructor(private http: HttpClient) {}

  getUsers(page = 1, limit = 10, search = ''): Observable<PaginatedResponse<User>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (search) {
      params = params.set('search', search);
    }
    return this.http.get<unknown>(this.baseUrl, { params }).pipe(
      map((raw) => this.normalizeUsersResponse(raw, page, limit))
    );
  }

  createUser(payload: {
    name: string;
    email: string;
    password: string;
    role: User['role'];
  }): Observable<User> {
    return this.http.post<User>(this.baseUrl, payload);
  }

  updateUserRole(userId: string, payload: UserRoleUpdate): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${userId}/role`, payload);
  }

  updateUser(userId: string, payload: Partial<Pick<User, 'name' | 'email'>>): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${userId}`, payload);
  }

  deleteUser(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${userId}`);
  }

  private normalizeUsersResponse(
    raw: unknown,
    page: number,
    limit: number
  ): PaginatedResponse<User> {
    const root = this.asObject(raw);
    const data = this.asObject(root['data']);

    const users =
      this.asUsers(raw) ||
      this.asUsers(root['users']) ||
      this.asUsers(root['data']) ||
      this.asUsers(data['users']) ||
      [];

    const pagination = this.asObject(data['pagination']);
    const total =
      this.asNumber(root['total']) ||
      this.asNumber(data['total']) ||
      this.asNumber(pagination['total']) ||
      users.length;

    const resolvedPage =
      this.asNumber(root['page']) ||
      this.asNumber(data['page']) ||
      this.asNumber(pagination['page']) ||
      page;

    const resolvedLimit =
      this.asNumber(root['limit']) ||
      this.asNumber(data['limit']) ||
      this.asNumber(pagination['limit']) ||
      limit;

    return {
      data: users,
      total,
      page: resolvedPage,
      limit: resolvedLimit,
      totalPages: Math.ceil(total / Math.max(resolvedLimit, 1))
    };
  }

  private asObject(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  }

  private asNumber(value: unknown): number {
    return typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  }

  private asUsers(value: unknown): User[] | null {
    if (!Array.isArray(value)) {
      return null;
    }

    return value as User[];
  }
}
