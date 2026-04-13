import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApplicationService } from './application.service';
import { JobService } from './job.service';
import { UserService } from './user.service';
import { ApplicationListResult } from '../models/application.model';
import { PaginatedResponse } from '../models/job.model';
import { User } from '../models/user.model';

export interface DashboardStats {
  totalJobs: number;
  totalApplications: number;
  totalUsers: number;
}

interface DashboardStatsApiResponse {
  totalJobs?: number;
  totalApplications?: number;
  totalUsers?: number;
  jobsCount?: number;
  applicationsCount?: number;
  usersCount?: number;
  totals?: {
    totalJobs?: number;
    totalApplications?: number;
    totalUsers?: number;
    jobsCount?: number;
    applicationsCount?: number;
    usersCount?: number;
  };
  stats?: {
    totalJobs?: number;
    totalApplications?: number;
    totalUsers?: number;
    jobsCount?: number;
    applicationsCount?: number;
    usersCount?: number;
  };
  data?: {
    totalJobs?: number;
    totalApplications?: number;
    totalUsers?: number;
    jobsCount?: number;
    applicationsCount?: number;
    usersCount?: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private readonly statsUrl = `${environment.apiBaseUrl}/admin/stats`;

  constructor(
    private http: HttpClient,
    private jobService: JobService,
    private applicationService: ApplicationService,
    private userService: UserService
  ) {}

  getDashboardStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStatsApiResponse>(this.statsUrl).pipe(
      map((res: DashboardStatsApiResponse) => {
        const source = res.data ?? res.stats ?? res.totals ?? res;
        return {
          totalJobs: source.totalJobs ?? source.jobsCount ?? 0,
          totalApplications: source.totalApplications ?? source.applicationsCount ?? 0,
          totalUsers: source.totalUsers ?? source.usersCount ?? 0
        };
      }),
      // Fall back to admin list services if /admin/stats is unavailable.
      catchError(() => this.getStatsFromListEndpoints())
    );
  }

  private getStatsFromListEndpoints(): Observable<DashboardStats> {
    return forkJoin({
      jobs: this.jobService
        .getJobs({ page: 1, limit: 1 })
        .pipe(catchError(() => of(this.emptyPaginatedResponse<unknown>()))),
      users: this.userService
        .getUsers(1, 1)
        .pipe(catchError(() => of(this.emptyPaginatedResponse<User>()))),
      applications: this.applicationService
        .getApplications('')
        .pipe(catchError(() => of(this.emptyApplicationsResponse())))
    }).pipe(
      map((res) => ({
        totalJobs: res.jobs.total ?? 0,
        totalApplications: res.applications.total ?? 0,
        totalUsers: res.users.total ?? 0
      }))
    );
  }

  private emptyPaginatedResponse<T>(): PaginatedResponse<T> {
    return {
      data: [],
      total: 0,
      page: 1,
      limit: 1,
      totalPages: 0
    };
  }

  private emptyApplicationsResponse(): ApplicationListResult {
    return {
      items: [],
      total: 0
    };
  }
}
