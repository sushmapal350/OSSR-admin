import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormBuilder, FormControl, Validators } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Job, PaginatedResponse } from '../../models/job.model';
import { Location } from '../../models/location.model';
import { JobService } from '../../services/job.service';
import { LocationService } from '../../services/location.service';

@Component({
  selector: 'app-jobs',
  templateUrl: './jobs.component.html',
  styleUrls: ['./jobs.component.scss'],
  standalone: false
})
export class JobsComponent implements OnInit {
  jobs: Job[] = [];
  displayedColumns = ['title', 'company', 'category', 'jobType', 'location', 'actions'];
  private readonly jobTypeOverridesKey = 'admin_job_type_overrides';

  loading = false;
  total = 0;
  page = 1;
  limit = 10;
  readonly minDescriptionLength = 30;
  readonly jobTypeOptions: Array<NonNullable<Job['jobType']>> = ['Full Time', 'Part Time', 'Remote'];
  readonly experienceLevelOptions: Array<NonNullable<Job['experienceLevel']>> = [
    'intern',
    'junior',
    'mid',
    'senior',
    'lead'
  ];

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
  editingJobLoading = false;
  showJobTypeBackendWarning = false;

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

  readonly form = this.fb.group({
    title: ['', Validators.required],
    company: ['', Validators.required],
    category: ['', Validators.required],
    experienceLevel: ['', Validators.required],
    jobType: ['', Validators.required],
    salaryRange: [''],
    exactSalary: [null as number | null, [Validators.required, Validators.min(0)]],
    location: ['', Validators.required],
    description: ['', [Validators.required, Validators.minLength(this.minDescriptionLength)]],
    shortDescription: ['', Validators.minLength(this.minDescriptionLength)],
    degree: [''],
    responsibilities: this.fb.array([this.createDynamicFieldControl()]),
    skills: this.fb.array([this.createDynamicFieldControl()]),
    benefits: this.fb.array([this.createDynamicFieldControl()])
  });

  constructor(
    private fb: FormBuilder,
    private jobService: JobService,
    private locationService: LocationService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadLocations();
    this.loadJobs();

    this.form.get('location')?.valueChanges.subscribe((value: string | null) => {
      this.filterLocations(value || '');
    });
  }

  get responsibilities(): FormArray<FormControl<string | null>> {
    return this.form.get('responsibilities') as FormArray<FormControl<string | null>>;
  }

  get skills(): FormArray<FormControl<string | null>> {
    return this.form.get('skills') as FormArray<FormControl<string | null>>;
  }

  get benefits(): FormArray<FormControl<string | null>> {
    return this.form.get('benefits') as FormArray<FormControl<string | null>>;
  }

  get previewJob(): Partial<Job> {
    return this.buildJobPayload();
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
          this.showJobTypeBackendWarning = res.data.some(
            (job) => !((job.jobType ?? job.type ?? job.employmentType ?? '').toString().trim())
          );
          this.jobs = this.applyLocalJobTypeOverrides(res.data);
          this.total = res.total;
          this.loading = false;
        },
        error: (err: HttpErrorResponse) => {
          this.loading = false;
          this.showJobTypeBackendWarning = false;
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
    this.editingJobLoading = true;

    this.jobService.getJobById(job._id).subscribe({
      next: (fullJob: Job) => {
        this.editingJobLoading = false;
        this.patchForm(fullJob);
      },
      error: (err: HttpErrorResponse) => {
        this.editingJobLoading = false;
        this.selectedJobId = null;
        this.snackBar.open(this.getErrorMessage(err, 'Failed to load the job for editing.'), 'Close', {
          duration: 4000
        });
      }
    });
  }

  cancelEdit(): void {
    this.selectedJobId = null;
    this.patchForm({});
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.snackBar.open('Please fix the form errors before submitting.', 'Close', {
        duration: 3000
      });
      return;
    }

    const payload = this.buildJobPayload();

    const isEditMode = !!this.selectedJobId;
    const request$ = isEditMode
      ? this.jobService.updateJob(this.selectedJobId as string, payload)
      : this.jobService.createJob(payload);

    this.submitting = true;

    request$.subscribe({
      next: (savedJob: Job) => {
        this.submitting = false;
        const submittedType = payload.jobType ?? this.extractJobType(payload);
        if (savedJob?._id && submittedType) {
          this.saveJobTypeOverride(savedJob._id, submittedType);
        }
        this.snackBar.open(isEditMode ? 'Job updated successfully.' : 'Job created successfully.', 'Close', {
          duration: 2500
        });
        if (!isEditMode) {
          this.search = '';
          this.categoryFilter = '';
          this.locationFilter = '';
        }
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

  addResponsibility(): void {
    this.responsibilities.push(this.createDynamicFieldControl());
  }

  removeResponsibility(index: number): void {
    this.removeDynamicField(this.responsibilities, index);
  }

  addSkill(): void {
    this.skills.push(this.createDynamicFieldControl());
  }

  removeSkill(index: number): void {
    this.removeDynamicField(this.skills, index);
  }

  addBenefit(): void {
    this.benefits.push(this.createDynamicFieldControl());
  }

  removeBenefit(index: number): void {
    this.removeDynamicField(this.benefits, index);
  }

  trackByIndex(index: number): number {
    return index;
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

  private patchForm(job: Partial<Job>): void {
    const normalizedExperienceLevel = job.experienceLevel ?? this.mapExperienceLevel(job.experience ?? '') ?? '';
    const normalizedJobType = this.extractJobType(job);

    this.form.patchValue({
      title: job.title ?? '',
      company: job.company ?? '',
      category: job.category ?? '',
      experienceLevel: normalizedExperienceLevel,
      jobType: normalizedJobType,
      salaryRange: job.salaryRange ?? '',
      exactSalary: job.exactSalary ?? job.salary ?? null,
      location: job.location ?? '',
      description: job.description ?? job.shortDescription ?? '',
      shortDescription: job.shortDescription ?? job.description ?? '',
      degree: job.degree ?? ''
    });

    this.setDynamicFieldValues(this.responsibilities, job.responsibilities);
    this.setDynamicFieldValues(this.skills, job.skills);
    this.setDynamicFieldValues(this.benefits, job.benefits);
  }

  private buildJobPayload(): Partial<Job> {
    const raw = this.form.getRawValue();
    const exactSalary = raw.exactSalary;
    const normalizedExperienceLevel = (raw.experienceLevel ?? '').trim() as Job['experienceLevel'];
    const normalizedJobType = (raw.jobType ?? '').trim() as Job['jobType'];
    const normalizedSalary =
      typeof exactSalary === 'number' ? exactSalary : exactSalary ? Number(exactSalary) : null;
    const normalizedDescription = (raw.description ?? '').trim();
    const normalizedShortDescription = (raw.shortDescription ?? '').trim();

    return {
      title: (raw.title ?? '').trim(),
      company: (raw.company ?? '').trim(),
      category: (raw.category ?? '').trim(),
      experience: normalizedExperienceLevel,
      experienceLevel: normalizedExperienceLevel,
      jobType: normalizedJobType,
      type: this.toApiType(normalizedJobType),
      salaryRange: (raw.salaryRange ?? '').trim(),
      exactSalary: normalizedSalary,
      salary: normalizedSalary ?? undefined,
      location: (raw.location ?? '').trim(),
      description: normalizedDescription || normalizedShortDescription,
      shortDescription: normalizedShortDescription || normalizedDescription,
      degree: (raw.degree ?? '').trim(),
      responsibilities: this.toCleanStringArray(this.responsibilities),
      skills: this.toCleanStringArray(this.skills),
      benefits: this.toCleanStringArray(this.benefits)
    };
  }

  private mapExperienceLevel(experience: string): Job['experienceLevel'] | undefined {
    const value = experience.toLowerCase();

    if (!value) {
      return undefined;
    }

    if (value.includes('intern')) {
      return 'intern';
    }

    if (value.includes('junior') || value.includes('fresher')) {
      return 'junior';
    }

    if (value.includes('senior')) {
      return 'senior';
    }

    if (value.includes('lead') || value.includes('principal')) {
      return 'lead';
    }

    const matchedYears = value.match(/(\d+)/);
    if (matchedYears) {
      const years = Number(matchedYears[1]);

      if (years <= 1) {
        return 'intern';
      }

      if (years <= 3) {
        return 'junior';
      }

      if (years <= 6) {
        return 'mid';
      }

      if (years <= 10) {
        return 'senior';
      }

      return 'lead';
    }

    return undefined;
  }

  getJobTypeLabel(job: Job): string {
    return this.extractJobType(job) || 'N/A';
  }

  private extractJobType(job: Partial<Job>): Job['jobType'] | '' {
    const raw = (job.jobType ?? job.type ?? job.employmentType ?? '').toString().trim().toLowerCase();

    if (!raw) {
      return '';
    }

    if (raw === 'full time' || raw === 'full-time') {
      return 'Full Time';
    }

    if (raw === 'part time' || raw === 'part-time') {
      return 'Part Time';
    }

    if (raw === 'remote') {
      return 'Remote';
    }

    return '';
  }

  private toApiType(jobType: Job['jobType'] | ''): string | undefined {
    if (!jobType) {
      return undefined;
    }

    if (jobType === 'Full Time') {
      return 'full-time';
    }

    if (jobType === 'Part Time') {
      return 'part-time';
    }

    return 'remote';
  }

  private applyLocalJobTypeOverrides(jobs: Job[]): Job[] {
    const overrides = this.getJobTypeOverrides();

    return jobs.map((job) => {
      if (!job?._id) {
        return job;
      }

      const existingType = this.extractJobType(job);
      const overrideType = overrides[job._id];

      if (existingType || !overrideType) {
        return job;
      }

      return {
        ...job,
        jobType: overrideType
      };
    });
  }

  private saveJobTypeOverride(jobId: string, jobType: Job['jobType'] | ''): void {
    if (!jobType) {
      return;
    }

    const overrides = this.getJobTypeOverrides();
    overrides[jobId] = jobType;
    localStorage.setItem(this.jobTypeOverridesKey, JSON.stringify(overrides));
  }

  private getJobTypeOverrides(): Record<string, Job['jobType']> {
    const raw = localStorage.getItem(this.jobTypeOverridesKey);

    if (!raw) {
      return {};
    }

    try {
      const parsed = JSON.parse(raw) as Record<string, Job['jobType']>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private setDynamicFieldValues(fieldArray: FormArray<FormControl<string | null>>, values?: string[]): void {
    fieldArray.clear();

    const cleanValues = (values ?? []).filter((value) => typeof value === 'string' && value.trim().length > 0);

    if (cleanValues.length === 0) {
      fieldArray.push(this.createDynamicFieldControl());
      return;
    }

    cleanValues.forEach((value) => {
      fieldArray.push(this.createDynamicFieldControl(value));
    });
  }

  private toCleanStringArray(fieldArray: FormArray<FormControl<string | null>>): string[] {
    return fieldArray.controls
      .map((control) => (control.value ?? '').trim())
      .filter((value) => value.length > 0);
  }

  private removeDynamicField(fieldArray: FormArray<FormControl<string | null>>, index: number): void {
    if (fieldArray.length === 1) {
      fieldArray.at(0).setValue('');
      return;
    }

    fieldArray.removeAt(index);
  }

  private createDynamicFieldControl(value = ''): FormControl<string | null> {
    return this.fb.control(value);
  }
}
