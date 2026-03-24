import { Component, OnInit } from '@angular/core';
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
  displayedColumns = ['name', 'email', 'role', 'createdAt', 'actions'];

  loading = false;
  total = 0;
  page = 1;
  limit = 10;
  search = '';

  readonly roles: Array<'admin' | 'recruiter' | 'candidate'> = ['admin', 'recruiter', 'candidate'];

  constructor(private userService: UserService, private snackBar: MatSnackBar) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.userService.getUsers(this.page, this.limit, this.search).subscribe({
      next: (res: PaginatedResponse<User>) => {
        this.users = res.data;
        this.total = res.total;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Failed to load users — check API connection', 'Close', { duration: 4000 });
      }
    });
  }

  applySearch(): void {
    this.page = 1;
    this.loadUsers();
  }

  updateRole(user: User, role: 'admin' | 'recruiter' | 'candidate'): void {
    this.userService.updateUserRole(user._id, { role }).subscribe(() => {
      this.snackBar.open('User role updated', 'Close', { duration: 2200 });
      user.role = role;
    });
  }

  deleteUser(userId: string): void {
    const isConfirmed = window.confirm('Delete this user account?');
    if (!isConfirmed) {
      return;
    }

    this.userService.deleteUser(userId).subscribe(() => {
      this.snackBar.open('User deleted', 'Close', { duration: 2200 });
      this.loadUsers();
    });
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadUsers();
  }
}
