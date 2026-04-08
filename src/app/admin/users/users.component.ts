import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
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
  errorMessage = '';
  total = 0;
  page = 1;
  limit = 10;
  search = '';

  readonly roles: Array<'admin' | 'user'> = ['admin', 'user'];

  constructor(private userService: UserService, private snackBar: MatSnackBar) {}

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
    const nextName = window.prompt('Edit name', user.name)?.trim();
    if (nextName === undefined || nextName === null || !nextName) {
      return;
    }

    const nextEmail = window.prompt('Edit email', user.email)?.trim().toLowerCase();
    if (nextEmail === undefined || nextEmail === null || !nextEmail) {
      return;
    }

    this.userService.updateUser(user._id, { name: nextName, email: nextEmail }).subscribe({
      next: (updated) => {
        user.name = updated?.name || nextName;
        user.email = updated?.email || nextEmail;
        this.snackBar.open('User updated', 'Close', { duration: 2200 });
      },
      error: (err: HttpErrorResponse) => {
        this.snackBar.open(this.getErrorMessage(err, 'Failed to update user.'), 'Close', { duration: 4000 });
      }
    });
  }

  updateRole(user: User, role: 'admin' | 'user'): void {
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
