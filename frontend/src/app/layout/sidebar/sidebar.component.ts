import { Component, input, output, computed, signal, inject, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer, switchMap, catchError, EMPTY } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/auth/auth.service';
import { SettingsService } from '../../core/services/settings.service';
import { AlertService } from '../../core/services/alert.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles: string[];
  badge?: boolean;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatTooltipModule],
  template: `
    <aside class="rail" [class.collapsed]="collapsed()">
      <div class="brand">
        <span class="mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/></svg>
        </span>
        @if (!collapsed()) {
          <span class="brand-name">{{ settingsService.platformName() }}</span>
        }
      </div>

      <nav class="nav" aria-label="Main navigation">
        @for (item of mainItems(); track item.route) {
          <a class="nav-item" [routerLink]="item.route" routerLinkActive="active"
             [matTooltip]="collapsed() ? item.label : ''" matTooltipPosition="right"
             [attr.aria-label]="collapsed() ? item.label : null">
            <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>
            @if (!collapsed()) {
              <span class="label">{{ item.label }}</span>
              @if (item.badge && newAlertCount() > 0) {
                <span class="count" [attr.aria-label]="newAlertCount() + ' new alerts'">{{ newAlertCount() }}</span>
              }
            } @else if (item.badge && newAlertCount() > 0) {
              <span class="dot" aria-hidden="true"></span>
            }
          </a>
        }
      </nav>

      <div class="bottom">
        @if (adminItem(); as admin) {
          <a class="nav-item" [routerLink]="admin.route" routerLinkActive="active"
             [matTooltip]="collapsed() ? admin.label : ''" matTooltipPosition="right"
             [attr.aria-label]="collapsed() ? admin.label : null">
            <mat-icon aria-hidden="true">{{ admin.icon }}</mat-icon>
            @if (!collapsed()) { <span class="label">{{ admin.label }}</span> }
          </a>
          @if (adminActive() && !collapsed()) {
            @for (child of adminChildren; track child.route) {
              <a class="nav-item sub" [routerLink]="child.route" routerLinkActive="active">
                <span class="label">{{ child.label }}</span>
              </a>
            }
          }
        }

        <div class="user">
          @if (!collapsed()) {
            <div class="who">
              <span class="name">{{ authService.user()?.name || 'User' }}</span>
              <span class="role">{{ authService.user()?.role || 'analyst' }}</span>
            </div>
          }
          <button type="button" class="icon-btn" (click)="logout()" aria-label="Sign out" matTooltip="Sign out" matTooltipPosition="right">
            <mat-icon aria-hidden="true">logout</mat-icon>
          </button>
          <button type="button" class="icon-btn" (click)="toggleCollapse.emit()"
                  [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                  [matTooltip]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'" matTooltipPosition="right">
            <mat-icon aria-hidden="true">{{ collapsed() ? 'keyboard_double_arrow_right' : 'keyboard_double_arrow_left' }}</mat-icon>
          </button>
        </div>
      </div>
    </aside>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .rail {
      width: 184px; height: 100%; display: flex; flex-direction: column;
      background: var(--bg-secondary); border-right: 1px solid var(--border-primary);
      padding: 0 8px 8px; box-sizing: border-box; overflow: hidden;
    }
    .rail.collapsed { width: 56px; align-items: stretch; }
    .brand { height: 48px; display: flex; align-items: center; gap: 8px; padding: 0 6px; flex-shrink: 0; min-width: 0; }
    .mark {
      width: 24px; height: 24px; border-radius: 6px; flex-shrink: 0;
      display: grid; place-items: center; border: 1px solid var(--border-secondary); color: var(--fg-primary);
    }
    .brand-name { font-size: 14px; font-weight: 600; color: var(--fg-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nav { display: flex; flex-direction: column; gap: 2px; padding-top: 8px; flex: 1; overflow-y: auto; }
    .nav-item {
      height: 32px; display: flex; align-items: center; gap: 10px; padding: 0 8px; border-radius: 6px;
      color: var(--fg-secondary); text-decoration: none; font-size: 14px; font-weight: 500;
      position: relative; box-sizing: border-box; min-width: 0;
    }
    .nav-item mat-icon { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; color: var(--fg-muted); }
    .nav-item:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .nav-item.active { background: var(--bg-hover); color: var(--fg-primary); }
    .nav-item.active mat-icon { color: var(--accent-primary); }
    .nav-item:focus-visible, .icon-btn:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: -2px; }
    .label { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .count { font-family: var(--font-mono); font-size: 12px; color: var(--fg-primary); background: var(--bg-tertiary); border: 1px solid var(--border-secondary); border-radius: 10px; padding: 0 6px; line-height: 18px; }
    .dot { position: absolute; top: 6px; right: 8px; width: 6px; height: 6px; border-radius: 50%; background: var(--fg-primary); }
    .nav-item.sub { height: 28px; padding-left: 36px; font-size: 13px; font-weight: 400; }
    .bottom { display: flex; flex-direction: column; gap: 2px; border-top: 1px solid var(--border-primary); padding-top: 8px; flex-shrink: 0; }
    .user { display: flex; align-items: center; gap: 2px; padding-top: 6px; }
    .rail.collapsed .user { flex-direction: column; }
    .who { flex: 1; min-width: 0; display: flex; flex-direction: column; padding-left: 8px; }
    .name { font-size: 14px; color: var(--fg-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .role { font-size: 13px; color: var(--fg-secondary); }
    .icon-btn {
      width: 28px; height: 28px; display: grid; place-items: center; flex-shrink: 0;
      border: 0; border-radius: 6px; background: transparent; color: var(--fg-secondary); cursor: pointer; padding: 0;
    }
    .icon-btn:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .icon-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `],
})
export class SidebarComponent implements OnInit {
  collapsed = input(false);
  toggleCollapse = output<void>();

  public authService = inject(AuthService);
  public settingsService = inject(SettingsService);
  private alertService = inject(AlertService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  newAlertCount = signal(0);
  private url = signal(this.router.url);

  private readonly allNavItems: NavItem[] = [
    { label: 'Dashboard', icon: 'space_dashboard', route: '/dashboard', roles: ['admin', 'analyst', 'viewer'] },
    { label: 'Events', icon: 'manage_search', route: '/events', roles: ['admin', 'analyst', 'viewer'] },
    { label: 'Alerts', icon: 'notifications_active', route: '/alerts', roles: ['admin', 'analyst', 'viewer'], badge: true },
    { label: 'Incidents', icon: 'assignment', route: '/incidents', roles: ['admin', 'analyst'] },
    { label: 'Rules', icon: 'rule', route: '/rules', roles: ['admin', 'analyst'] },
    { label: 'Log imports', icon: 'upload_file', route: '/imports', roles: ['admin', 'analyst'] },
    { label: 'Reports', icon: 'description', route: '/reports', roles: ['admin', 'analyst', 'viewer'] },
  ];

  readonly adminChildren: NavItem[] = [
    { label: 'Users', icon: 'people', route: '/administration/users', roles: ['admin'] },
    { label: 'Audit logs', icon: 'history', route: '/administration/audit-logs', roles: ['admin'] },
    { label: 'Settings', icon: 'settings', route: '/administration/settings', roles: ['admin'] },
  ];

  mainItems = computed(() => {
    const user = this.authService.user();
    if (!user) return [];
    return this.allNavItems.filter(item => item.roles.includes(user.role));
  });

  adminItem = computed<NavItem | null>(() =>
    this.authService.user()?.role === 'admin'
      ? { label: 'Administration', icon: 'admin_panel_settings', route: '/administration/users', roles: ['admin'] }
      : null
  );

  adminActive = computed(() => this.url().startsWith('/administration'));

  ngOnInit() {
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(e => {
      if (e instanceof NavigationEnd) this.url.set(e.urlAfterRedirects);
    });

    timer(0, 60_000)
      .pipe(
        switchMap(() =>
          this.alertService
            .getAlerts({ status: 'new', limit: 1, sortBy: 'createdAt', sortOrder: 'desc' })
            .pipe(catchError(() => EMPTY))
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => this.newAlertCount.set(res.pagination.total));
  }

  logout() {
    this.authService.logout().subscribe();
  }
}
