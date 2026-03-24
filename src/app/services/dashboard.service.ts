import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { PaginatedResponse } from '../models/job.model';

export interface DashboardStats {
  totalJobs: number;
  totalApplications: number;
  totalUsers: number;
}

interface DashboardStatsApiResponse {
  totalJobs?: number;
  totalApplications?: number;
  totalUsers?: number;
  data?: {
    totalJobs?: number;
    totalApplications?: number;
    totalUsers?: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private readonly statsUrl = `${environment.apiBaseUrl}/admin/stats`;
  private readonly jobsUrl = `${environment.apiBaseUrl}/admin/jobs`;
  private readonly usersUrl = `${environment.apiBaseUrl}/admin/users`;
  private readonly applicationsUrl = `${environment.apiBaseUrl}/admin/applications`;

  constructor(private http: HttpClient) {}

  getDashboardStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStatsApiResponse>(this.statsUrl).pipe(
      map((res: DashboardStatsApiResponse) => {
        const source = res.data ?? res;
        return {
          totalJobs: source.totalJobs ?? 0,
          totalApplications: source.totalApplications ?? 0,
          totalUsers: source.totalUsers ?? 0
        };
      }),
      // Fall back to aggregate endpoints if /admin/stats is not implemented yet.
      catchError(() => this.getStatsFromListEndpoints())
    );
  }

  private getStatsFromListEndpoints(): Observable<DashboardStats> {
    const params = new HttpParams().set('page', '1').set('limit', '1');

    return forkJoin({
      jobs: this.http
        .get<PaginatedResponse<unknown>>(this.jobsUrl, { params })
        .pipe(catchError(() => of({ total: 0 } as PaginatedResponse<unknown>))),
      users: this.http
        .get<PaginatedResponse<unknown>>(this.usersUrl, { params })
        .pipe(catchError(() => of({ total: 0 } as PaginatedResponse<unknown>))),
      applications: this.http
        .get<PaginatedResponse<unknown>>(this.applicationsUrl, { params })
        .pipe(catchError(() => of({ total: 0 } as PaginatedResponse<unknown>)))
    }).pipe(
      map((res) => ({
        totalJobs: res.jobs.total ?? 0,
        totalApplications: res.applications.total ?? 0,
        totalUsers: res.users.total ?? 0
      }))
    );
  }
}
