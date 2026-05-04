import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subject, filter, takeUntil } from 'rxjs';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: false
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.syncOverlayStateForRoute(this.router.url);

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event) => {
        const navigation = event as NavigationEnd;
        this.syncOverlayStateForRoute(navigation.urlAfterRedirects);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private clearGlobalOverlays(): void {
    if (typeof document === 'undefined') {
      return;
    }

    const staleBackdrops = document.querySelectorAll(
      '.cdk-overlay-backdrop, .cdk-overlay-dark-backdrop, .mat-drawer-backdrop'
    );
    staleBackdrops.forEach((element) => element.remove());

    const overlayContainers = document.querySelectorAll('.cdk-overlay-container:empty');
    overlayContainers.forEach((element) => element.remove());

    document.body.classList.remove('cdk-global-scrollblock');
    document.body.style.removeProperty('overflow');
    document.body.style.removeProperty('padding-right');
  }

  private syncOverlayStateForRoute(url: string): void {
    if (typeof document === 'undefined') {
      return;
    }

    const isLoginRoute = url.startsWith('/admin/login');
    document.body.classList.toggle('admin-login-route', isLoginRoute);

    if (!isLoginRoute) {
      return;
    }

    this.clearGlobalOverlays();
    setTimeout(() => this.clearGlobalOverlays());
  }
}
