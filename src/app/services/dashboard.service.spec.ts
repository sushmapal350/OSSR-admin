import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ApplicationService } from './application.service';
import { DashboardService, DashboardStats } from './dashboard.service';
import { JobService } from './job.service';
import { UserService } from './user.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let httpMock: HttpTestingController;
  let jobService: jasmine.SpyObj<JobService>;
  let applicationService: jasmine.SpyObj<ApplicationService>;
  let userService: jasmine.SpyObj<UserService>;

  beforeEach(() => {
    jobService = jasmine.createSpyObj<JobService>('JobService', ['getJobs']);
    applicationService = jasmine.createSpyObj<ApplicationService>('ApplicationService', ['getApplications']);
    userService = jasmine.createSpyObj<UserService>('UserService', ['getUsers']);

    TestBed.configureTestingModule({
      providers: [
        DashboardService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: JobService, useValue: jobService },
        { provide: ApplicationService, useValue: applicationService },
        { provide: UserService, useValue: userService }
      ]
    });

    service = TestBed.inject(DashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('maps dashboard stats from the stats endpoint response', () => {
    let actualStats: DashboardStats | undefined;

    service.getDashboardStats().subscribe((stats) => {
      actualStats = stats;
    });

    const request = httpMock.expectOne('/api/admin/stats');
    expect(request.request.method).toBe('GET');
    request.flush({
      stats: {
        jobsCount: 12,
        applicationsCount: 34,
        usersCount: 56
      }
    });

    expect(actualStats).toEqual({
      totalJobs: 12,
      totalApplications: 34,
      totalUsers: 56
    });
  });

  it('falls back to list services when the stats endpoint fails', () => {
    jobService.getJobs.and.returnValue(of({ data: [], total: 9, page: 1, limit: 1, totalPages: 9 }));
    applicationService.getApplications.and.returnValue(of({ items: [], total: 14 }));
    userService.getUsers.and.returnValue(of({ data: [], total: 21, page: 1, limit: 1, totalPages: 21 }));

    let actualStats: DashboardStats | undefined;

    service.getDashboardStats().subscribe((stats) => {
      actualStats = stats;
    });

    const request = httpMock.expectOne('/api/admin/stats');
    request.flush('server error', { status: 500, statusText: 'Server Error' });

    expect(jobService.getJobs).toHaveBeenCalledWith({ page: 1, limit: 1 });
    expect(applicationService.getApplications).toHaveBeenCalledWith('');
    expect(userService.getUsers).toHaveBeenCalledWith(1, 1);
    expect(actualStats).toEqual({
      totalJobs: 9,
      totalApplications: 14,
      totalUsers: 21
    });
  });

  it('keeps available totals when one fallback service fails', () => {
    jobService.getJobs.and.returnValue(of({ data: [], total: 5, page: 1, limit: 1, totalPages: 5 }));
    applicationService.getApplications.and.returnValue(throwError(() => new Error('applications failed')));
    userService.getUsers.and.returnValue(of({ data: [], total: 8, page: 1, limit: 1, totalPages: 8 }));

    let actualStats: DashboardStats | undefined;

    service.getDashboardStats().subscribe((stats) => {
      actualStats = stats;
    });

    const request = httpMock.expectOne('/api/admin/stats');
    request.flush('server error', { status: 404, statusText: 'Not Found' });

    expect(actualStats).toEqual({
      totalJobs: 5,
      totalApplications: 0,
      totalUsers: 8
    });
  });
});