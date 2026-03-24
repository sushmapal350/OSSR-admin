import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { DashboardService, DashboardStats } from '../../services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
  standalone: false
})
export class DashboardComponent implements OnInit {
  loading = true;
  errorMessage = '';

  stats = this.getFallbackStats();

  constructor(private dashboardService: DashboardService) {}

  ngOnInit(): void {
    this.fetchStats();
  }

  fetchStats(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService
      .getDashboardStats()
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (res: DashboardStats) => {
          this.stats = [
            { label: 'Total Jobs', value: res.totalJobs, icon: 'work_outline' },
            { label: 'Total Applications', value: res.totalApplications, icon: 'description' },
            { label: 'Total Users', value: res.totalUsers, icon: 'group' }
          ];
        },
        error: () => {
          this.errorMessage = 'Unable to load dashboard stats. Showing fallback values.';
          this.stats = this.getFallbackStats();
        }
      });
  }

  private getFallbackStats(): Array<{ label: string; value: number; icon: string }> {
    return [
      { label: 'Total Jobs', value: 0, icon: 'work_outline' },
      { label: 'Total Applications', value: 0, icon: 'description' },
      { label: 'Total Users', value: 0, icon: 'group' }
    ];
  }
}
