import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PaginatedResponse } from '../models/job.model';
import { ApplicationStatusUpdate, JobApplication } from '../models/application.model';

@Injectable({
  providedIn: 'root'
})
export class ApplicationService {
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/applications`;

  constructor(private http: HttpClient) {}

  getApplications(page = 1, limit = 10, status = ''): Observable<PaginatedResponse<JobApplication>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<PaginatedResponse<JobApplication>>(this.baseUrl, { params });
  }

  updateStatus(applicationId: string, payload: ApplicationStatusUpdate): Observable<JobApplication> {
    return this.http.patch<JobApplication>(`${this.baseUrl}/${applicationId}/status`, payload);
  }
}
