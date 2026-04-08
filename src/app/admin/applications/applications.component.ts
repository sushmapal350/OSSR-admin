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
  displayedColumns = ['applicant', 'jobTitle', 'shortDescription', 'status', 'createdAt', 'cv', 'details', 'actions'];
  expandedApplicationId: string | null = null;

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

  toggleDetails(item: JobApplication): void {
    const id = this.getApplicationId(item);
    this.expandedApplicationId = this.expandedApplicationId === id ? null : id;
  }

  isExpanded(item: JobApplication): boolean {
    return this.expandedApplicationId === this.getApplicationId(item);
  }

  getJobTitle(item: JobApplication): string {
    return item.jobTitle || item.title || item.jobId || '-';
  }

  getShortDescription(item: JobApplication): string {
    const shortText = item.jobShortDescription || item.shortDescription;
    if (shortText && shortText.trim()) {
      return shortText.trim();
    }

    const longText = this.getLongDescription(item);
    if (!longText) {
      return '-';
    }

    return longText.length > 120 ? `${longText.slice(0, 117)}...` : longText;
  }

  getLongDescription(item: JobApplication): string {
    const fullText = item.jobLongDescription || item.longDescription || item.description || '';
    return fullText.trim();
  }

  hasLongDescription(item: JobApplication): boolean {
    return Boolean(this.getLongDescription(item));
  }

  viewCv(item: JobApplication): void {
    const cvUrl = this.resolveCvUrl(item);
    if (!cvUrl) {
      this.snackBar.open('CV not available for this application', 'Close', { duration: 2500 });
      return;
    }

    window.open(cvUrl, '_blank', 'noopener,noreferrer');
  }

  downloadCv(item: JobApplication): void {
    const cvUrl = this.resolveCvUrl(item);
    if (!cvUrl) {
      this.snackBar.open('CV not available for this application', 'Close', { duration: 2500 });
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = cvUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.download = this.getCvFileName(item, cvUrl);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  hasCv(item: JobApplication): boolean {
    return Boolean(this.getRawCvUrl(item));
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadApplications();
  }

  private getRawCvUrl(item: JobApplication): string {
    const maybeExtended = item as JobApplication & {
      cvUrl?: string;
      resume?: string;
      cv?: string;
    };

    return (
      item.resumeUrl || maybeExtended.cvUrl || maybeExtended.resume || maybeExtended.cv || ''
    ).trim();
  }

  private resolveCvUrl(item: JobApplication): string | null {
    const raw = this.getRawCvUrl(item);
    if (!raw) {
      return null;
    }

    try {
      return new URL(raw, window.location.origin).toString();
    } catch {
      return raw;
    }
  }

  private getCvFileName(item: JobApplication, url: string): string {
    const safeName = (item.applicantName || 'applicant').replace(/\s+/g, '-').toLowerCase();
    const byPath = url.split('?')[0].split('/').pop();
    return byPath && byPath.includes('.') ? byPath : `${safeName}-cv.pdf`;
  }

  private getApplicationId(item: JobApplication): string {
    return item._id || item.id || `${item.jobId}-${item.userId}`;
  }
}
