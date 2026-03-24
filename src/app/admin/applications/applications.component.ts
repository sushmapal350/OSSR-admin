import { Component, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PaginatedResponse } from '../../models/job.model';
import { JobApplication } from '../../models/application.model';
import { ApplicationService } from '../../services/application.service';

@Component({
  selector: 'app-applications',
  templateUrl: './applications.component.html',
  styleUrls: ['./applications.component.css'],
  standalone: false
})
export class ApplicationsComponent implements OnInit {
  applications: JobApplication[] = [];
  displayedColumns = ['applicant', 'job', 'status', 'createdAt', 'actions'];

  loading = false;
  total = 0;
  page = 1;
  limit = 10;
  statusFilter = '';

  readonly statuses: Array<'pending' | 'shortlisted' | 'rejected'> = [
    'pending',
    'shortlisted',
    'rejected'
  ];

  constructor(private applicationService: ApplicationService, private snackBar: MatSnackBar) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications(): void {
    this.loading = true;
    this.applicationService.getApplications(this.page, this.limit, this.statusFilter).subscribe({
      next: (res: PaginatedResponse<JobApplication>) => {
        this.applications = res.data;
        this.total = res.total;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Failed to load applications — check API connection', 'Close', { duration: 4000 });
      }
    });
  }

  applyFilter(): void {
    this.page = 1;
    this.loadApplications();
  }

  updateStatus(item: JobApplication, status: 'pending' | 'shortlisted' | 'rejected'): void {
    this.applicationService.updateStatus(item._id, { status }).subscribe(() => {
      item.status = status;
      this.snackBar.open('Application status updated', 'Close', { duration: 2200 });
    });
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadApplications();
  }
}
