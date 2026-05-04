import { Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.css'],
  standalone: false
})
export class AdminLoginComponent {
  isLoading = false;
  error = '';
  readonly bypassAuth = environment.bypassAdminAuth;

  form = this.fb.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router) {}

  submit(): void {
    if (this.form.invalid || this.isLoading) {
      this.form.markAllAsTouched();
      return;
    }

    this.error = '';
    this.isLoading = true;
    const raw = this.form.getRawValue();
    this.authService
      .login({
        identifier: raw.identifier || '',
        password: raw.password || ''
      })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: () => {
          if (!this.authService.isAdmin()) {
            this.authService.clearSession();
            this.error = 'This account does not have admin access.';
            return;
          }

          this.router.navigate(['/admin/dashboard']);
        },
        error: (err) => {
          this.error = err?.error?.message || 'Invalid credentials. Please try again.';
        }
      });
  }
}
