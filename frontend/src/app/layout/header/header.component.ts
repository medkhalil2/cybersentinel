import { Component, input, inject, signal, computed, OnInit, DestroyRef, HostListener, ElementRef, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer, switchMap, catchError, EMPTY } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { DashboardSummary } from '../../shared/models/dashboard.model';
import { ChangePasswordDialogComponent } from './change-password-dialog.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule, MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, MatTooltipModule],
  template: `
    <header class="bar" role="banner">
      <h1 class="title">{{ pageTitle() }}</h1>

      @if (summary(); as s) {
        <p class="posture" aria-label="Platform summary">
          <span><b>{{ s.totalEvents | number }}</b> events</span>
          <span class="sep" aria-hidden="true">·</span>
          <span><b>{{ s.totalAlerts | number }}</b> alerts</span>
          <span class="sep" aria-hidden="true">·</span>
          <span><b>{{ s.openIncidents | number }}</b> open incidents</span>
          <span class="sep" aria-hidden="true">·</span>
          <span><b>{{ s.activeRules | number }}</b> rules enabled</span>
        </p>
      }

      <div class="spacer"></div>

      <label class="search">
        <mat-icon aria-hidden="true">search</mat-icon>
        <input #searchInput type="search" placeholder="Search events" aria-label="Search events (Ctrl+K)"
               autocomplete="off" (keydown.enter)="search(searchInput.value)" (keydown.escape)="searchInput.blur()" />
        <kbd>Ctrl K</kbd>
      </label>

      <button type="button" class="icon-btn" (click)="toggleTheme()"
              [attr.aria-label]="isDarkMode() ? 'Switch to light mode' : 'Switch to dark mode'"
              [matTooltip]="isDarkMode() ? 'Light mode' : 'Dark mode'" matTooltipPosition="below">
        <mat-icon aria-hidden="true">{{ isDarkMode() ? 'light_mode' : 'dark_mode' }}</mat-icon>
      </button>

      <button type="button" class="icon-btn user-btn" [matMenuTriggerFor]="userMenu" aria-label="User menu">
        <span class="avatar" aria-hidden="true">{{ userInitials() }}</span>
      </button>

      <mat-menu #userMenu="matMenu" xPosition="before">
        <div class="menu-head">
          <span class="menu-name">{{ authService.user()?.name }}</span>
          <span class="menu-sub">{{ authService.user()?.email }} · {{ authService.user()?.role }}</span>
        </div>
        <mat-divider></mat-divider>
        <button mat-menu-item (click)="changePassword()">
          <mat-icon aria-hidden="true">password</mat-icon>
          <span>Change password</span>
        </button>
        <button mat-menu-item (click)="logout()">
          <mat-icon aria-hidden="true">logout</mat-icon>
          <span>Sign out</span>
        </button>
      </mat-menu>
    </header>
  `,
  styles: [`
    :host { display: block; flex-shrink: 0; }
    .bar {
      height: 48px; display: flex; align-items: center; gap: 8px; padding: 0 16px; box-sizing: border-box;
      background: var(--bg-primary); border-bottom: 1px solid var(--border-primary);
    }
    .title { margin: 0; font-size: 15px; font-weight: 600; color: var(--fg-primary); white-space: nowrap; }
    .posture { margin: 0 0 0 16px; display: flex; gap: 8px; font-size: 14px; color: var(--fg-secondary); white-space: nowrap; overflow: hidden; }
    .posture b { font-family: var(--font-mono); font-weight: 500; color: var(--fg-primary); }
    .sep { color: var(--fg-muted); }
    .spacer { flex: 1; }
    .search {
      display: flex; align-items: center; gap: 6px; width: 240px; height: 32px; padding: 0 8px; box-sizing: border-box;
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: 6px; color: var(--fg-muted);
    }
    .search:focus-within { border-color: var(--accent-primary); outline: 1px solid var(--accent-primary); }
    .search mat-icon { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; }
    .search input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; color: var(--fg-primary); font: inherit; font-size: 14px; }
    .search input::placeholder { color: var(--fg-muted); }
    .search input::-webkit-search-cancel-button { display: none; }
    kbd { font-family: var(--font-mono); font-size: 12px; color: var(--fg-muted); border: 1px solid var(--border-secondary); border-radius: 4px; padding: 0 4px; }
    .icon-btn {
      width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px;
      background: transparent; color: var(--fg-secondary); cursor: pointer;
    }
    .icon-btn:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .icon-btn:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: -2px; }
    .icon-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .avatar {
      width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center;
      background: var(--bg-hover); border: 1px solid var(--border-secondary); color: var(--fg-primary); font-size: 12px; font-weight: 600;
    }
    .menu-head { display: flex; flex-direction: column; padding: 8px 16px; }
    .menu-name { font-size: 14px; font-weight: 600; color: var(--fg-primary); }
    .menu-sub { font-size: 13px; color: var(--fg-secondary); }
    @media (max-width: 1100px) { .posture { display: none; } }
    @media (max-width: 700px) { .search { width: 140px; } kbd { display: none; } }
  `],
})
export class HeaderComponent implements OnInit {
  pageTitle = input('Dashboard');

  authService = inject(AuthService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private dashboardService = inject(DashboardService);
  private destroyRef = inject(DestroyRef);

  private searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  isDarkMode = signal(true);
  summary = signal<DashboardSummary['summary'] | null>(null);

  userInitials = computed(() => {
    const name = this.authService.user()?.name || 'User';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });

  ngOnInit() {
    const savedTheme = localStorage.getItem('theme');
    this.isDarkMode.set(savedTheme ? savedTheme === 'dark' : true);
    this.applyTheme();

    // Posture summary; a failed refresh keeps the last known numbers.
    timer(0, 60_000)
      .pipe(
        switchMap(() => this.dashboardService.getSummary().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => this.summary.set(res.summary));
  }

  @HostListener('document:keydown', ['$event'])
  onShortcut(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      const el = this.searchInput()?.nativeElement;
      el?.focus();
      el?.select();
    }
  }

  search(query: string) {
    const q = query.trim();
    if (!q) return;
    const el = this.searchInput()?.nativeElement;
    if (el) {
      el.value = '';
      el.blur();
    }
    this.router.navigate(['/events'], { queryParams: { search: q } });
  }

  toggleTheme() {
    this.isDarkMode.update(v => !v);
    localStorage.setItem('theme', this.isDarkMode() ? 'dark' : 'light');
    this.applyTheme();
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.isDarkMode() ? 'dark' : 'light');
  }

  changePassword() {
    this.dialog.open(ChangePasswordDialogComponent);
  }

  logout() {
    this.authService.logout().subscribe();
  }
}
