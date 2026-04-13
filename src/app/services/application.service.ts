import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { PaginatedResponse } from '../models/job.model';
import {
  ApplicationListResult,
  ApplicationStatus,
  ApplicationStatusUpdate,
  JobApplication
} from '../models/application.model';

@Injectable({
  providedIn: 'root'
})
export class ApplicationService {
  private readonly baseUrl = `${environment.apiBaseUrl}/applications`;

  constructor(private http: HttpClient) {}

  getApplications(status = ''): Observable<ApplicationListResult> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }

    return this.http
      .get<PaginatedResponse<JobApplication> | JobApplication[] | { data?: JobApplication[]; applications?: JobApplication[]; total?: number }>(
        this.baseUrl,
        { params }
      )
      .pipe(map((response) => this.normalizeListResponse(response)));
  }

  updateStatus(applicationId: string, payload: ApplicationStatusUpdate): Observable<JobApplication> {
    return this.http
      .patch<JobApplication | { data?: JobApplication }>(`${this.baseUrl}/${applicationId}/status`, payload)
      .pipe(
        map((response) => {
          const application = this.hasDataWrapper(response) ? response.data : response;
          return this.normalizeApplication(application ?? { status: 'pending' });
        })
      );
  }

  private normalizeListResponse(
    response: PaginatedResponse<JobApplication> | JobApplication[] | { data?: JobApplication[]; applications?: JobApplication[]; total?: number }
  ): ApplicationListResult {
    if (Array.isArray(response)) {
      return {
        items: response.map((item) => this.normalizeApplication(item)),
        total: response.length
      };
    }

    const data = this.getResponseData(response);
    const total = response.total ?? data.length;

    return {
      items: data.map((item) => this.normalizeApplication(item)),
      total
    };
  }

  private normalizeApplication(item: JobApplication): JobApplication {
    const normalizedStatus = this.normalizeStatus(item.status);
    const rawItem = item as unknown as Record<string, unknown>;
    const jobRecord = this.asRecord(rawItem['job']) ?? this.asRecord(rawItem['jobId']);
    const applicantRecord =
      this.asRecord(rawItem['user']) ??
      this.asRecord(rawItem['applicant']) ??
      this.asRecord(rawItem['candidate']) ??
      this.asRecord(rawItem['userId']);
    const resumeUrl = this.extractAssetUrlFromSources(
      rawItem['resumeUrl'],
      rawItem['cvUrl'],
      rawItem['resume'],
      rawItem['cv'],
      rawItem['resumeFile'],
      rawItem['attachment'],
      rawItem['attachmentUrl'],
      rawItem['document'],
      rawItem['documentUrl'],
      rawItem['documentPath'],
      rawItem['resumePath'],
      rawItem['cvPath'],
      rawItem['file'],
      rawItem['fileUrl'],
      rawItem['filePath'],
      applicantRecord
    );

    return {
      ...item,
      _id: item._id ?? item.id,
      id: item.id ?? item._id,
      jobTitle:
        this.firstNonEmpty(
          item.jobTitle,
          item.title,
          this.getString(jobRecord, 'title'),
          this.getString(jobRecord, 'jobTitle'),
          this.getString(jobRecord, 'name')
        ) ?? undefined,
      jobShortDescription:
        this.firstNonEmpty(
          item.jobShortDescription,
          item.shortDescription,
          this.getString(jobRecord, 'shortDescription'),
          this.getString(jobRecord, 'summary')
        ) ?? undefined,
      jobLongDescription:
        this.firstNonEmpty(
          item.jobLongDescription,
          item.longDescription,
          item.description,
          this.getString(jobRecord, 'longDescription'),
          this.getString(jobRecord, 'description')
        ) ?? undefined,
      applicantName:
        this.firstNonEmpty(
          item.applicantName,
          item.name,
          this.getString(applicantRecord, 'name'),
          this.getString(applicantRecord, 'fullName'),
          this.joinName(applicantRecord)
        ) ?? undefined,
      applicantEmail:
        this.firstNonEmpty(item.applicantEmail, item.email, this.getString(applicantRecord, 'email')) ?? undefined,
      applicantPhone:
        this.firstNonEmpty(
          item.applicantPhone,
          item.phone,
          this.getString(applicantRecord, 'phone'),
          this.getString(applicantRecord, 'phoneNumber'),
          this.getString(applicantRecord, 'mobile')
        ) ?? undefined,
      resumeUrl: resumeUrl ?? undefined,
      status: normalizedStatus
    };
  }

  private normalizeStatus(status?: ApplicationStatus): ApplicationStatus {
    if (status === 'shortlisted') {
      return 'selected';
    }

    return status ?? 'pending';
  }

  private hasDataWrapper(response: JobApplication | { data?: JobApplication }): response is { data?: JobApplication } {
    return 'data' in response;
  }

  private getResponseData(
    response: PaginatedResponse<JobApplication> | { data?: JobApplication[]; applications?: JobApplication[]; total?: number }
  ): JobApplication[] {
    if ('applications' in response) {
      return response.data ?? response.applications ?? [];
    }

    return response.data ?? [];
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  }

  private getString(source: Record<string, unknown> | null, key: string): string | null {
    if (!source) {
      return null;
    }

    const value = source[key];
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private firstNonEmpty(...values: Array<string | null | undefined>): string | null {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    return null;
  }

  private joinName(source: Record<string, unknown> | null): string | null {
    const firstName = this.getString(source, 'firstName');
    const lastName = this.getString(source, 'lastName');
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();

    return fullName || null;
  }

  private extractAssetUrl(value: unknown): string | null {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }

    const record = this.asRecord(value);
    if (!record) {
      return null;
    }

    return this.firstNonEmpty(
      this.getString(record, 'url'),
      this.getString(record, 'path'),
      this.getString(record, 'fileUrl'),
      this.getString(record, 'filePath'),
      this.getString(record, 'downloadUrl'),
      this.getString(record, 'attachmentUrl'),
      this.getString(record, 'documentUrl'),
      this.getString(record, 'documentPath'),
      this.getString(record, 'resumeUrl'),
      this.getString(record, 'resumePath'),
      this.getString(record, 'cvUrl'),
      this.getString(record, 'cvPath'),
      this.extractAssetUrl(record['resume']),
      this.extractAssetUrl(record['cv']),
      this.extractAssetUrl(record['attachment']),
      this.extractAssetUrl(record['document']),
      this.extractAssetUrl(record['file']),
      this.getString(record, 'secure_url'),
      this.getString(record, 'location')
    );
  }

  private extractAssetUrlFromSources(...values: unknown[]): string | null {
    for (const value of values) {
      const extractedValue = this.extractAssetUrl(value);
      if (extractedValue) {
        return extractedValue;
      }
    }

    return null;
  }
}
