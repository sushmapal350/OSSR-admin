import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.css'],
  standalone: false
})
export class AdminLayoutComponent {
  sidebarOpened = true;

  navItems = [
    { label: 'Dashboard', icon: 'dashboard', route: '/admin/dashboard' },
    { label: 'Jobs', icon: 'work_outline', route: '/admin/jobs' },
    { label: 'Users', icon: 'group', route: '/admin/users' },
    { label: 'Applications', icon: 'description', route: '/admin/applications' },
    { label: 'Categories', icon: 'category', route: '/admin/categories' }
  ];

  constructor(private authService: AuthService, private router: Router) {}

  get adminName(): string {
    return this.authService.getAdminProfile()?.name || 'Admin';
  }

  logout(): void {
    this.authService.logout();
  }

  closeMobileSidebar(): void {
    if (window.innerWidth < 992) {
      this.sidebarOpened = false;
    }
  }

  goProfile(): void {
    this.router.navigate(['/admin/dashboard']);
  }
}
