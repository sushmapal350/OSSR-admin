import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize, map, of, switchMap } from 'rxjs';
import { PaginatedResponse } from '../../models/job.model';
import { User } from '../../models/user.model';
import { UserService } from '../../services/user.service';

@Component({
  selector: 'app-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css'],
  standalone: false
})
export class UsersComponent implements OnInit {
  users: User[] = [];

  loading = false;
  saving = false;
  showPassword = false;
  errorMessage = '';
  total = 0;
  page = 1;
  limit = 10;
  search = '';
  selectedUserId: string | null = null;

  readonly roles: Array<User['role']> = ['admin', 'user', 'recruiter', 'candidate'];

  form = this.fb.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    password: [''],
    role: this.fb.nonNullable.control<User['role']>('user', Validators.required)
  });

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private snackBar: MatSnackBar
  ) {
    this.setPasswordRequirement();
  }

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.errorMessage = '';
    this.userService.getUsers(this.page, this.limit, this.search).subscribe({
      next: (res: PaginatedResponse<User>) => {
        this.users = res.data;
        this.total = res.total;
        this.page = res.page;
        this.limit = res.limit;
        this.loading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        this.users = [];
        this.total = 0;
        this.errorMessage = this.getErrorMessage(err, 'Failed to load users. Check API connection.');
        this.snackBar.open(this.errorMessage, 'Close', { duration: 4000 });
      }
    });
  }

  applySearch(): void {
    this.page = 1;
    this.loadUsers();
  }

  editUser(user: User): void {
    this.selectedUserId = user._id;
    this.form.patchValue({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role
    });
    this.setPasswordRequirement();
  }

  updateRole(user: User, role: User['role']): void {
    this.userService.updateUserRole(user._id, { role }).subscribe({
      next: () => {
        user.role = role;
        this.snackBar.open('User role updated', 'Close', { duration: 2200 });
      },
      error: (err: HttpErrorResponse) => {
        this.snackBar.open(this.getErrorMessage(err, 'Failed to update role.'), 'Close', { duration: 4000 });
      }
    });
  }

  deleteUser(userId: string): void {
    const isConfirmed = window.confirm('Delete this user account?');
    if (!isConfirmed) {
      return;
    }

    this.userService.deleteUser(userId).subscribe({
      next: () => {
        this.snackBar.open('User deleted', 'Close', { duration: 2200 });
        if (this.users.length === 1 && this.page > 1) {
          this.page -= 1;
        }
        this.loadUsers();
      },
      error: (err: HttpErrorResponse) => {
        this.snackBar.open(this.getErrorMessage(err, 'Failed to delete user.'), 'Close', { duration: 4000 });
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadUsers();
  }

  saveUser(): void {
    this.setPasswordRequirement();

    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;

    const raw = this.form.getRawValue();
    const name = (raw.name || '').trim();
    const email = (raw.email || '').trim().toLowerCase();
    const password = raw.password || '';
    const role = raw.role || 'user';

    const request$ = this.selectedUserId
      ? this.userService.updateUser(this.selectedUserId, { name, email }).pipe(
          switchMap((updatedUser) => {
            const currentRole = this.users.find((user) => user._id === this.selectedUserId)?.role;

            if (!this.selectedUserId || currentRole === role) {
              return of(updatedUser);
            }

            return this.userService.updateUserRole(this.selectedUserId, { role }).pipe(
              map((roleUpdatedUser) => ({
                ...updatedUser,
                role: roleUpdatedUser?.role || role
              }))
            );
          })
        )
      : this.userService.createUser({ name, email, password, role });

    request$
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          this.snackBar.open(this.selectedUserId ? 'User updated' : 'User created', 'Close', {
            duration: 2200
          });
          this.cancelEdit();
          this.loadUsers();
        },
        error: (err: HttpErrorResponse) => {
          this.snackBar.open(this.getErrorMessage(err, 'Failed to save user.'), 'Close', {
            duration: 4000
          });
        }
      });
  }

  cancelEdit(): void {
    this.selectedUserId = null;
    this.showPassword = false;
    this.form.reset({
      name: '',
      email: '',
      password: '',
      role: 'user'
    });
    this.setPasswordRequirement();
  }

  get isEditing(): boolean {
    return !!this.selectedUserId;
  }

  private setPasswordRequirement(): void {
    const passwordControl = this.form.get('password');

    if (!passwordControl) {
      return;
    }

    if (this.selectedUserId) {
      passwordControl.disable({ emitEvent: false });
      passwordControl.clearValidators();
    } else {
      passwordControl.enable({ emitEvent: false });
      passwordControl.setValidators([Validators.required, Validators.minLength(6)]);
    }

    passwordControl.updateValueAndValidity({ emitEvent: false });
  }

  private getErrorMessage(err: HttpErrorResponse, fallback: string): string {
    const responseError = err?.error;

    if (typeof responseError === 'string' && responseError.trim()) {
      const maybeHtml = responseError.trim().toLowerCase();
      if (maybeHtml.startsWith('<!doctype html') || maybeHtml.startsWith('<html')) {
        return fallback;
      }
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
}
