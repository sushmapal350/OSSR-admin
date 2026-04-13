import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';
import { ApplicationStatus, JobApplication } from '../../models/application.model';
import { environment } from '../../../environments/environment';
import { ApplicationService } from '../../services/application.service';

@Component({
  selector: 'app-applications',
  templateUrl: './applications.component.html',
  styleUrls: ['./applications.component.css'],
  standalone: false
})
export class ApplicationsComponent implements OnInit {
  applications: JobApplication[] = [];
  displayedColumns = ['applicant', 'jobTitle', 'status', 'createdAt', 'cv', 'details', 'actions'];
  selectedApplication: JobApplication | null = null;
  expandedDescriptionId: string | null = null;

  loading = false;
  updatingApplicationId: string | null = null;
  errorMessage = '';
  total = 0;
  statusFilter: 'all' | 'pending' | 'selected' | 'rejected' = 'all';

  readonly filterOptions: Array<{ label: string; value: 'all' | 'pending' | 'selected' | 'rejected' }> = [
    { label: 'All', value: 'all' },
    { label: 'Pending', value: 'pending' },
    { label: 'Selected', value: 'selected' },
    { label: 'Rejected', value: 'rejected' }
  ];

  readonly statuses: Array<'pending' | 'selected' | 'rejected'> = [
    'pending',
    'selected',
    'rejected'
  ];

  constructor(private applicationService: ApplicationService, private snackBar: MatSnackBar) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications(): void {
    this.loading = true;
    this.errorMessage = '';

    this.applicationService.getApplications(this.statusFilter === 'all' ? '' : this.statusFilter).subscribe({
      next: (result) => {
        this.applications = result.items;
        this.total = result.total;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Failed to load applications. Please try again.';
        this.snackBar.open('Failed to load applications', 'Close', { duration: 4000 });
      }
    });
  }

  applyFilter(): void {
    this.loadApplications();
  }

  updateStatus(item: JobApplication, status: 'pending' | 'selected' | 'rejected'): void {
    const applicationId = this.getApplicationId(item);
    if (!applicationId || item.status === status) {
      return;
    }

    this.updatingApplicationId = applicationId;
    this.applicationService
      .updateStatus(applicationId, { status })
      .pipe(finalize(() => (this.updatingApplicationId = null)))
      .subscribe({
        next: () => {
          this.snackBar.open('Application status updated successfully', 'Close', { duration: 2500 });
          this.loadApplications();
        },
        error: () => {
          this.snackBar.open('Unable to update application status', 'Close', { duration: 3500 });
        }
      });
  }

  openDetails(item: JobApplication): void {
    this.selectedApplication = item;
  }

  closeDetails(): void {
    this.selectedApplication = null;
  }

  toggleDescription(item: JobApplication): void {
    const id = this.getApplicationId(item);
    this.expandedDescriptionId = this.expandedDescriptionId === id ? null : id;
  }

  isDescriptionExpanded(item: JobApplication): boolean {
    return this.expandedDescriptionId === this.getApplicationId(item);
  }

  getJobTitle(item: JobApplication): string {
    const jobTitle = this.firstNonEmpty(
      item.jobTitle,
      item.title,
      this.getNestedString(item.job, 'title'),
      this.getNestedString(item.job, 'jobTitle'),
      this.getNestedString(item.jobId, 'title')
    );

    return jobTitle ?? this.getScalarString(item.jobId) ?? '-';
  }

  getShortDescription(item: JobApplication): string {
    const shortText = (item.jobShortDescription || item.shortDescription || '').trim();
    if (shortText) {
      return shortText;
    }

    const longText = this.getLongDescription(item);
    if (!longText) {
      return '-';
    }

    return longText;
  }

  getDescriptionPreview(item: JobApplication): string {
    const description = this.getShortDescription(item);
    if (description === '-' || description.length <= 20) {
      return description;
    }

    return `${description.slice(0, 20)}...`;
  }

  getLongDescription(item: JobApplication): string {
    const fullText = item.jobLongDescription || item.longDescription || item.description || '';
    return fullText.trim();
  }

  hasDescription(item: JobApplication): boolean {
    return this.getShortDescription(item) !== '-';
  }

  shouldShowDescriptionToggle(item: JobApplication): boolean {
    return this.getShortDescription(item).length > 20;
  }

  viewCv(item: JobApplication): void {
    const cvUrl = this.resolveCvUrl(item);
    if (!cvUrl) {
      this.snackBar.open('CV not available for this application', 'Close', { duration: 2500 });
      return;
    }

    const openedWindow = window.open(cvUrl, '_blank', 'noopener,noreferrer');
    if (!openedWindow) {
      this.snackBar.open('Unable to open CV. Please allow pop-ups and try again.', 'Close', { duration: 3000 });
    }
  }

  hasCv(item: JobApplication): boolean {
    return Boolean(this.getRawCvUrl(item));
  }

  getStatusLabel(status: ApplicationStatus): string {
    return status === 'shortlisted' ? 'Selected' : `${status.charAt(0).toUpperCase()}${status.slice(1)}`;
  }

  getStatusClass(status: ApplicationStatus): string {
    return status === 'shortlisted' ? 'selected' : status;
  }

  getAppliedDate(item: JobApplication): string | undefined {
    return item.appliedAt || item.createdAt;
  }

  getApplicantName(item: JobApplication): string {
    return (
      this.firstNonEmpty(
        item.applicantName,
        item.name,
        this.getNestedString(item.user, 'name'),
        this.getNestedString(item.user, 'fullName'),
        this.getNestedString(item.userId, 'name'),
        this.getNestedString(item.userId, 'fullName'),
        this.joinName(item.user),
        this.joinName(item.userId)
      ) ?? '-'
    );
  }

  getApplicantEmail(item: JobApplication): string {
    return this.firstNonEmpty(item.applicantEmail, item.email, this.getNestedString(item.user, 'email'), this.getNestedString(item.userId, 'email')) ?? '-';
  }

  getApplicantPhone(item: JobApplication): string {
    return (
      this.firstNonEmpty(
        item.applicantPhone,
        item.phone,
        this.getNestedString(item.user, 'phone'),
        this.getNestedString(item.user, 'phoneNumber'),
        this.getNestedString(item.userId, 'phone'),
        this.getNestedString(item.userId, 'phoneNumber')
      ) ?? '-'
    );
  }

  getModalDescription(item: JobApplication): string {
    return this.getLongDescription(item) || this.getShortDescription(item);
  }

  getJobInfo(item: JobApplication): string {
    const title = this.getJobTitle(item);
    const identifier =
      this.getScalarString(item.jobId) ||
      item.job?._id ||
      item.job?.id ||
      this.getNestedString(item.jobId, '_id') ||
      this.getNestedString(item.jobId, 'id');

    return identifier && identifier !== title ? `${title} (${identifier})` : title;
  }

  private getRawCvUrl(item: JobApplication): string {
    return (
      this.firstNonEmpty(
        item.resumeUrl,
        item.cvUrl,
        this.getNestedString(item.user, 'resumeUrl'),
        this.getNestedString(item.user, 'resumePath'),
        this.getNestedString(item.user, 'cvUrl'),
        this.getNestedString(item.user, 'cvPath'),
        this.getNestedString(item.userId, 'resumeUrl'),
        this.getNestedString(item.userId, 'resumePath'),
        this.getNestedString(item.userId, 'cvUrl'),
        this.getNestedString(item.userId, 'cvPath'),
        this.getScalarString(item.resume),
        this.getScalarString(item.cv),
        this.getNestedString(item.resume, 'url'),
        this.getNestedString(item.resume, 'path'),
        this.getNestedString(item.resume, 'fileUrl'),
        this.getNestedString(item.resume, 'filePath'),
        this.getNestedString(item.resume, 'downloadUrl'),
        this.getNestedString(item.resume, 'attachmentUrl'),
        this.getNestedString(item.resume, 'documentUrl'),
        this.getNestedString(item.resume, 'location'),
        this.getNestedString(item.cv, 'url'),
        this.getNestedString(item.cv, 'path'),
        this.getNestedString(item.cv, 'fileUrl'),
        this.getNestedString(item.cv, 'filePath'),
        this.getNestedString(item.cv, 'downloadUrl'),
        this.getNestedString(item.cv, 'attachmentUrl'),
        this.getNestedString(item.cv, 'documentUrl'),
        this.getNestedString(item.cv, 'location'),
        this.getNestedString(item.user, 'attachmentUrl'),
        this.getNestedString(item.user, 'documentUrl'),
        this.getNestedString(item.user, 'fileUrl'),
        this.getNestedString(item.user, 'filePath'),
        this.getNestedString(item.userId, 'attachmentUrl'),
        this.getNestedString(item.userId, 'documentUrl'),
        this.getNestedString(item.userId, 'fileUrl'),
        this.getNestedString(item.userId, 'filePath'),
        this.getNestedString(this.getNestedValue(item.user, 'resume'), 'url'),
        this.getNestedString(this.getNestedValue(item.user, 'resume'), 'path'),
        this.getNestedString(this.getNestedValue(item.user, 'resume'), 'fileUrl'),
        this.getNestedString(this.getNestedValue(item.user, 'resume'), 'filePath'),
        this.getNestedString(this.getNestedValue(item.user, 'cv'), 'url'),
        this.getNestedString(this.getNestedValue(item.user, 'cv'), 'path'),
        this.getNestedString(this.getNestedValue(item.user, 'cv'), 'fileUrl'),
        this.getNestedString(this.getNestedValue(item.user, 'cv'), 'filePath'),
        this.getNestedString(this.getNestedValue(item.userId, 'resume'), 'url'),
        this.getNestedString(this.getNestedValue(item.userId, 'resume'), 'path'),
        this.getNestedString(this.getNestedValue(item.userId, 'resume'), 'fileUrl'),
        this.getNestedString(this.getNestedValue(item.userId, 'resume'), 'filePath'),
        this.getNestedString(this.getNestedValue(item.userId, 'cv'), 'url'),
        this.getNestedString(this.getNestedValue(item.userId, 'cv'), 'path'),
        this.getNestedString(this.getNestedValue(item.userId, 'cv'), 'fileUrl'),
        this.getNestedString(this.getNestedValue(item.userId, 'cv'), 'filePath')
      ) ?? ''
    );
  }

  private resolveCvUrl(item: JobApplication): string | null {
    const raw = this.getRawCvUrl(item);
    if (!raw) {
      return null;
    }

    const normalized = this.normalizeCvPath(raw);
    if (!normalized) {
      return null;
    }

    if (/^(https?:|blob:|data:)/i.test(normalized)) {
      return normalized;
    }

    const proxiedUrl = this.resolveProxiedFileUrl(normalized);
    if (proxiedUrl) {
      return proxiedUrl;
    }

    try {
      return new URL(normalized, window.location.origin).toString();
    } catch {
      return normalized;
    }
  }

  private getApplicationId(item: JobApplication): string {
    return item._id || item.id || `${item.jobId || 'job'}-${item.userId || 'user'}`;
  }

  private firstNonEmpty(...values: Array<string | null | undefined>): string | null {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    return null;
  }

  private getScalarString(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private normalizeCvPath(value: string): string | null {
    const trimmedValue = value.trim();
    if (!trimmedValue) {
      return null;
    }

    const normalizedSlashes = trimmedValue.replace(/\\+/g, '/');
    if (/^(https?:|blob:|data:)/i.test(normalizedSlashes)) {
      return normalizedSlashes;
    }

    if (/^[a-zA-Z]:\//.test(normalizedSlashes)) {
      const publicPath = this.extractPublicAssetPath(normalizedSlashes);
      return publicPath ?? null;
    }

    return normalizedSlashes.startsWith('/') ? normalizedSlashes : `/${normalizedSlashes}`;
  }

  private extractPublicAssetPath(path: string): string | null {
    const lowerCasePath = path.toLowerCase();
    const publicFolders = ['/uploads/', '/files/', '/resumes/', '/media/'];

    for (const folder of publicFolders) {
      const folderIndex = lowerCasePath.indexOf(folder);
      if (folderIndex >= 0) {
        return path.slice(folderIndex).replace(/\/+/g, '/');
      }
    }

    return null;
  }

  private resolveProxiedFileUrl(path: string): string | null {
    const proxyablePrefixes = ['/uploads/', '/files/', '/resumes/', '/media/'];
    const matchedPrefix = proxyablePrefixes.find((prefix) => path.toLowerCase().startsWith(prefix));
    if (!matchedPrefix) {
      return null;
    }

    const apiBase = environment.apiBaseUrl.trim();
    if (/^https?:\/\//i.test(apiBase)) {
      const backendOrigin = new URL(apiBase).origin;
      return new URL(path, backendOrigin).toString();
    }

    return new URL(path, window.location.origin).toString();
  }

  private getNestedString(source: unknown, key: string): string | null {
    if (!source || typeof source !== 'object') {
      return null;
    }

    const value = (source as Record<string, unknown>)[key];
    return this.getScalarString(value);
  }

  private getNestedValue(source: unknown, key: string): unknown {
    if (!source || typeof source !== 'object') {
      return null;
    }

    return (source as Record<string, unknown>)[key];
  }

  private joinName(source: unknown): string | null {
    if (!source || typeof source !== 'object') {
      return null;
    }

    const record = source as Record<string, unknown>;
    const firstName = this.getScalarString(record['firstName']);
    const lastName = this.getScalarString(record['lastName']);
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();

    return fullName || null;
  }
}
