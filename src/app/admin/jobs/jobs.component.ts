import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Job, PaginatedResponse } from '../../models/job.model';
import { Location } from '../../models/location.model';
import { JobService } from '../../services/job.service';
import { LocationService } from '../../services/location.service';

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

  readonly categoryOptions: string[] = [
    'Technical & Digital Transformation',
    'Telecommunications',
    'Corporate Roles',
    'Back Office & IT/ES Roles',
    'Operations & Field Service',
    'Software Developer'
  ];

  search = '';
  categoryFilter = '';
  locationFilter = '';
  selectedJobId: string | null = null;
  submitting = false;

  readonly defaultLocations: Location[] = [
    { id: 1, name: 'Delhi' },
    { id: 2, name: 'Mumbai' },
    { id: 3, name: 'Bangalore' },
    { id: 4, name: 'Hyderabad' },
    { id: 5, name: 'Pune' }
  ];
  locations: Location[] = this.defaultLocations;
  loadingLocations = false;
  filteredLocations: Location[] = this.defaultLocations;

  form;

  constructor(private fb: FormBuilder, private jobService: JobService, private locationService: LocationService, private snackBar: MatSnackBar) {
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
    this.loadLocations();
    this.loadJobs();
    
    // Listen to location field changes for autocomplete filtering
    this.form.get('location')?.valueChanges.subscribe((value: string | null) => {
      this.filterLocations(value || '');
    });
  }

  loadLocations(): void {
    this.loadingLocations = true;
    this.locationService.getLocations().subscribe({
      next: (res: Location[]) => {
        this.locations = res && res.length > 0 ? res : this.defaultLocations;
        this.filteredLocations = this.locations;
        this.loadingLocations = false;
      },
      error: (err: HttpErrorResponse) => {
        this.loadingLocations = false;
        console.warn('Failed to load locations from API, using defaults:', err);
        this.locations = this.defaultLocations;
        this.filteredLocations = this.locations;
      }
    });
  }

  filterLocations(value: string): void {
    const filterValue = (value || '').toLowerCase().trim();
    if (!filterValue) {
      this.filteredLocations = this.locations;
    } else {
      this.filteredLocations = this.locations.filter((loc) =>
        loc.name.toLowerCase().includes(filterValue)
      );
    }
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
          this.snackBar.open(this.getErrorMessage(err, 'Failed to load jobs. Check API connection.'), 'Close', {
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
      title: (raw.title ?? '').trim(),
      company: (raw.company ?? '').trim(),
      location: (raw.location ?? '').trim(),
      category: (raw.category ?? '').trim(),
      experienceLevel: (raw.experienceLevel ?? 'mid') as Job['experienceLevel'],
      salary: raw.salary ?? 0,
      description: (raw.description ?? '').trim()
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
        this.snackBar.open(this.getErrorMessage(err, 'Failed to save job. Please check your input.'), 'Close', {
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
        this.snackBar.open(this.getErrorMessage(err, 'Failed to delete job.'), 'Close', { duration: 4000 });
      }
    });
  }

  private getErrorMessage(err: HttpErrorResponse, fallback: string): string {
    const responseError = err?.error;

    if (typeof responseError === 'string' && responseError.trim()) {
      return responseError;
    }

    if (responseError && typeof responseError === 'object') {
      const obj = responseError as { message?: string; error?: string; errors?: unknown };

      if (obj.message) {
        return obj.message;
      }

      if (obj.error) {
        return obj.error;
      }

      if (Array.isArray(obj.errors) && obj.errors.length > 0) {
        return String(obj.errors[0]);
      }
    }

    if (err.status === 0) {
      return 'Network error: backend unreachable or CORS blocked the request.';
    }

    return fallback;
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadJobs();
  }
}
