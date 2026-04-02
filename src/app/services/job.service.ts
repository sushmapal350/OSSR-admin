import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Job, JobQueryParams, PaginatedResponse } from '../models/job.model';

@Injectable({
  providedIn: 'root'
})
export class JobService {
  private readonly adminJobsUrl = `${environment.apiBaseUrl}/admin/jobs`;
  private readonly jobsUrl = `${environment.apiBaseUrl}/jobs`;

  constructor(private http: HttpClient) {}

  getJobs(params: JobQueryParams): Observable<PaginatedResponse<Job>> {
    let queryParams = new HttpParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        // Admin jobs endpoint expects `keyword` instead of `search`.
        const queryKey = key === 'search' ? 'keyword' : key;
        queryParams = queryParams.set(queryKey, String(value));
      }
    });

    return this.http.get<unknown>(this.adminJobsUrl, { params: queryParams }).pipe(
      map((res) => this.normalizePaginatedJobsResponse(res))
    );
  }

  getJobById(id: string): Observable<Job> {
    return this.http.get<unknown>(`${this.jobsUrl}/${id}`).pipe(map((res) => this.unwrapJob(res)));
  }

  createJob(payload: Partial<Job>): Observable<Job> {
    return this.http.post<unknown>(this.jobsUrl, payload).pipe(map((res) => this.unwrapJob(res)));
  }

  updateJob(id: string, payload: Partial<Job>): Observable<Job> {
    return this.http.put<unknown>(`${this.jobsUrl}/${id}`, payload).pipe(map((res) => this.unwrapJob(res)));
  }

  deleteJob(id: string): Observable<void> {
    return this.http.delete<void>(`${this.jobsUrl}/${id}`);
  }

  private normalizePaginatedJobsResponse(response: unknown): PaginatedResponse<Job> {
    if (Array.isArray(response)) {
      return {
        data: response as Job[],
        total: response.length,
        page: 1,
        limit: response.length || 10,
        totalPages: 1
      };
    }

    const res = this.asObject(response);
    const dataContainer = this.asObject(res['data']);

    const data = this.asArray<Job>(res['data'])
      ?? this.asArray<Job>(res['jobs'])
      ?? this.asArray<Job>(res['items'])
      ?? this.asArray<Job>(res['results'])
      ?? this.asArray<Job>(dataContainer['jobs'])
      ?? this.asArray<Job>(dataContainer['items'])
      ?? this.asArray<Job>(dataContainer['results'])
      ?? [];

    const pagination = this.asObject(res['pagination']);
    const nestedPagination = this.asObject(dataContainer['pagination']);

    const total = this.asNumber(res['total'])
      ?? this.asNumber(res['count'])
      ?? this.asNumber(res['totalCount'])
      ?? this.asNumber(pagination['total'])
      ?? this.asNumber(nestedPagination['total'])
      ?? data.length;

    const page = this.asNumber(res['page'])
      ?? this.asNumber(pagination['page'])
      ?? this.asNumber(nestedPagination['page'])
      ?? 1;

    const limit = this.asNumber(res['limit'])
      ?? this.asNumber(pagination['limit'])
      ?? this.asNumber(nestedPagination['limit'])
      ?? data.length
      ?? 10;

    const totalPages = this.asNumber(res['totalPages'])
      ?? this.asNumber(pagination['totalPages'])
      ?? this.asNumber(nestedPagination['totalPages'])
      ?? Math.max(1, Math.ceil(total / Math.max(limit, 1)));

    return {
      data,
      total,
      page,
      limit,
      totalPages
    };
  }

  private unwrapJob(response: unknown): Job {
    const res = this.asObject(response);

    if (res['data'] && typeof res['data'] === 'object') {
      return res['data'] as unknown as Job;
    }

    if (res['job'] && typeof res['job'] === 'object') {
      return res['job'] as unknown as Job;
    }

    return res as unknown as Job;
  }

  private asObject(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  }

  private asArray<T>(value: unknown): T[] | null {
    return Array.isArray(value) ? (value as T[]) : null;
  }

  private asNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
  }
}
