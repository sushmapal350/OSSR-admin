import { CommonModule } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { of, throwError } from 'rxjs';
import { DashboardService } from '../../services/dashboard.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let dashboardService: jasmine.SpyObj<DashboardService>;

  beforeEach(async () => {
    dashboardService = jasmine.createSpyObj<DashboardService>('DashboardService', ['getDashboardStats']);

    await TestBed.configureTestingModule({
      declarations: [DashboardComponent],
      imports: [
        CommonModule,
        NoopAnimationsModule,
        MatButtonModule,
        MatCardModule,
        MatIconModule,
        MatProgressSpinnerModule
      ],
      providers: [{ provide: DashboardService, useValue: dashboardService }]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  it('loads live dashboard stats on init', () => {
    dashboardService.getDashboardStats.and.returnValue(
      of({ totalJobs: 3, totalApplications: 7, totalUsers: 11 })
    );

    fixture.detectChanges();

    expect(component.loading).toBeFalse();
    expect(component.errorMessage).toBe('');
    expect(component.stats).toEqual([
      { label: 'Total Jobs', value: 3, icon: 'work_outline' },
      { label: 'Total Applications', value: 7, icon: 'description' },
      { label: 'Total Users', value: 11, icon: 'group' }
    ]);
  });

  it('falls back to zeroed cards when stats loading fails', () => {
    dashboardService.getDashboardStats.and.returnValue(throwError(() => new Error('load failed')));

    fixture.detectChanges();

    expect(component.loading).toBeFalse();
    expect(component.errorMessage).toContain('Unable to load dashboard stats');
    expect(component.stats).toEqual([
      { label: 'Total Jobs', value: 0, icon: 'work_outline' },
      { label: 'Total Applications', value: 0, icon: 'description' },
      { label: 'Total Users', value: 0, icon: 'group' }
    ]);
  });
});