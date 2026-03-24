import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AdminGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(): boolean | UrlTree {
    if (environment.bypassAdminAuth) {
      return true;
    }

    const isAllowed = this.authService.hasToken() && this.authService.isAdmin();

    if (isAllowed) {
      return true;
    }

    return this.router.createUrlTree(['/admin/login']);
  }
}
