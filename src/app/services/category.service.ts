import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Category } from '../models/category.model';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private readonly baseUrl = `${environment.apiBaseUrl}/categories`;
  private readonly fallbackBaseUrl = `${environment.apiBaseUrl}/admin/categories`;
  private readonly localStorageKey = 'admin_categories_fallback';

  constructor(private http: HttpClient) {}

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(this.baseUrl).pipe(
      catchError((error) =>
        this.retryOnNotFound(error, () =>
          this.http.get<Category[]>(this.fallbackBaseUrl).pipe(
            catchError((fallbackError) => this.resolveLocalFallback(fallbackError, () => this.readLocalCategories()))
          )
        )
      )
    );
  }

  createCategory(payload: Partial<Category>): Observable<Category> {
    return this.http.post<Category>(this.baseUrl, payload).pipe(
      catchError((error) =>
        this.retryOnNotFound(error, () =>
          this.http.post<Category>(this.fallbackBaseUrl, payload).pipe(
            catchError((fallbackError) => this.resolveLocalFallback(fallbackError, () => this.createLocalCategory(payload)))
          )
        )
      )
    );
  }

  updateCategory(id: string, payload: Partial<Category>): Observable<Category> {
    return this.http.put<Category>(`${this.baseUrl}/${id}`, payload).pipe(
      catchError((error) =>
        this.retryOnNotFound(error, () =>
          this.http.put<Category>(`${this.fallbackBaseUrl}/${id}`, payload).pipe(
            catchError((fallbackError) =>
              this.resolveLocalFallback(fallbackError, () => this.updateLocalCategory(id, payload))
            )
          )
        )
      )
    );
  }

  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      catchError((error) =>
        this.retryOnNotFound(error, () =>
          this.http.delete<void>(`${this.fallbackBaseUrl}/${id}`).pipe(
            catchError((fallbackError) => this.resolveLocalFallback(fallbackError, () => this.deleteLocalCategory(id)))
          )
        )
      )
    );
  }

  private retryOnNotFound<T>(error: unknown, fallbackRequest: () => Observable<T>): Observable<T> {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return fallbackRequest();
    }

    return throwError(() => error);
  }

  private resolveLocalFallback<T>(error: unknown, localFallback: () => T): Observable<T> {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return of(localFallback());
    }

    return throwError(() => error);
  }

  private readLocalCategories(): Category[] {
    const rawValue = this.getStorage().getItem(this.localStorageKey);

    if (!rawValue) {
      return [];
    }

    try {
      const parsed = JSON.parse(rawValue);
      return Array.isArray(parsed) ? (parsed as Category[]) : [];
    } catch {
      return [];
    }
  }

  private createLocalCategory(payload: Partial<Category>): Category {
    const categories = this.readLocalCategories();
    const now = new Date().toISOString();
    const category: Category = {
      _id: this.createLocalId(),
      name: payload.name?.trim() ?? '',
      slug: payload.slug?.trim() || undefined,
      description: payload.description?.trim() || undefined,
      createdAt: now,
      updatedAt: now
    };

    categories.unshift(category);
    this.writeLocalCategories(categories);
    return category;
  }

  private updateLocalCategory(id: string, payload: Partial<Category>): Category {
    const categories = this.readLocalCategories();
    const categoryIndex = categories.findIndex((category) => category._id === id);

    if (categoryIndex === -1) {
      throw new Error('Category not found in local fallback storage.');
    }

    const updatedCategory: Category = {
      ...categories[categoryIndex],
      name: payload.name?.trim() ?? categories[categoryIndex].name,
      slug: payload.slug?.trim() || undefined,
      description: payload.description?.trim() || undefined,
      updatedAt: new Date().toISOString()
    };

    categories[categoryIndex] = updatedCategory;
    this.writeLocalCategories(categories);
    return updatedCategory;
  }

  private deleteLocalCategory(id: string): void {
    const categories = this.readLocalCategories().filter((category) => category._id !== id);
    this.writeLocalCategories(categories);
  }

  private writeLocalCategories(categories: Category[]): void {
    this.getStorage().setItem(this.localStorageKey, JSON.stringify(categories));
  }

  private createLocalId(): string {
    return `local-category-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private getStorage(): Storage {
    return window.localStorage;
  }
}
