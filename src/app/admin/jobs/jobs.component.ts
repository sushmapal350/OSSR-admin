import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Job, PaginatedResponse } from '../../models/job.model';
import { JobService } from '../../services/job.service';

@Component({
  selector: 'app-jobs',
  templateUrl: './jobs.component.html',
  styleUrls: ['./jobs.component.css'],
  standalone: false
})
export class JobsComponent implements OnInit {
  jobs: Job[] = [];
  displayedColumns = ['title', 'company', 'location', 'experienceLevel', 'salary', 'actions'];

  loading = false;
  total = 0;
  page = 1;
  limit = 10;

  search = '';
  categoryFilter = '';
  locationFilter = '';
  selectedJobId: string | null = null;
  submitting = false;

  form;

  constructor(private fb: FormBuilder, private jobService: JobService, private snackBar: MatSnackBar) {
    this.form = this.fb.group({
      title: ['', Validators.required],
      company: ['', Validators.required],
      location: ['', Validators.required],
      category: ['', Validators.required],
      experienceLevel: ['mid', Validators.required],
      salary: [null as number | null, [Validators.required, Validators.min(0)]],
      description: ['', [Validators.required, Validators.minLength(20)]]
    });
  }

  ngOnInit(): void {
    this.loadJobs();
  }

  loadJobs(): void {
    this.loading = true;
    this.jobService
      .getJobs({
        page: this.page,
        limit: this.limit,
        search: this.search,
        category: this.categoryFilter,
        location: this.locationFilter
      })
      .subscribe({
        next: (res: PaginatedResponse<Job>) => {
          this.jobs = res.data;
          this.total = res.total;
          this.loading = false;
        },
        error: (err: HttpErrorResponse) => {
          this.loading = false;
          this.snackBar.open(err?.error?.message || 'Failed to load jobs — check API connection', 'Close', {
            duration: 4000
          });
        }
      });
  }

  applyFilters(): void {
    this.page = 1;
    this.loadJobs();
  }

  clearFilters(): void {
    this.search = '';
    this.categoryFilter = '';
    this.locationFilter = '';
    this.page = 1;
    this.loadJobs();
  }

  editJob(job: Job): void {
    this.selectedJobId = job._id;
    this.form.patchValue({
      title: job.title,
      company: job.company,
      location: job.location,
      category: job.category,
      experienceLevel: job.experienceLevel || 'mid',
      salary: job.salary ?? null,
      description: job.description
    });
  }

  cancelEdit(): void {
    this.selectedJobId = null;
    this.form.reset({
      experienceLevel: 'mid'
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.snackBar.open('Please fix the form errors before submitting.', 'Close', {
        duration: 3000
      });
      return;
    }

    const raw = this.form.getRawValue();
    const payload: Partial<Job> = {
      title: raw.title ?? '',
      company: raw.company ?? '',
      location: raw.location ?? '',
      category: raw.category ?? '',
      experienceLevel: (raw.experienceLevel ?? 'mid') as Job['experienceLevel'],
      salary: raw.salary ?? 0,
      description: raw.description ?? ''
    };

    const request$ = this.selectedJobId
      ? this.jobService.updateJob(this.selectedJobId, payload)
      : this.jobService.createJob(payload);

    this.submitting = true;

    request$.subscribe({
      next: () => {
        this.submitting = false;
        this.snackBar.open(this.selectedJobId ? 'Job updated' : 'Job created', 'Close', {
          duration: 2500
        });
        this.page = 1;
        this.cancelEdit();
        this.loadJobs();
      },
      error: (err: HttpErrorResponse) => {
        this.submitting = false;
        this.snackBar.open(err?.error?.message || 'Failed to save job. Please check your input.', 'Close', {
          duration: 4000
        });
      }
    });
  }

  deleteJob(id: string): void {
    const isConfirmed = window.confirm('Delete this job? This action cannot be undone.');
    if (!isConfirmed) {
      return;
    }

    this.jobService.deleteJob(id).subscribe({
      next: () => {
        this.snackBar.open('Job deleted', 'Close', { duration: 2500 });
        this.loadJobs();
      },
      error: (err: HttpErrorResponse) => {
        this.snackBar.open(err?.error?.message || 'Failed to delete job.', 'Close', { duration: 4000 });
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadJobs();
  }
}
