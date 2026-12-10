import { Component, signal, inject, OnInit } from '@angular/core';
import { SettingsService } from '../../core/services/settings.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    SidebarComponent,
    HeaderComponent,
  ],
  template: `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <div class="shell">
      <app-sidebar
        [collapsed]="sidebarCollapsed()"
        (toggleCollapse)="toggleSidebar()"
      ></app-sidebar>

      <div class="main-content">
        <app-header
          [pageTitle]="pageTitle()"
        ></app-header>

        <main id="main-content" class="page-content" role="main" tabindex="-1">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100vh; }
    .shell { display: flex; height: 100%; background: var(--bg-primary); }
    .skip-link {
      position: fixed; top: 8px; left: 8px; z-index: 1000; padding: 8px 12px; border-radius: 6px;
      background: var(--accent-primary); color: var(--bg-primary); font-weight: 600; transform: translateY(-160%);
    }
    .skip-link:focus { transform: translateY(0); }
    .main-content { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; overflow: hidden; }
    .page-content { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow-y: auto; padding: 0; background: var(--bg-primary); }
    .page-content:focus { outline: none; }
    .page-content > ::ng-deep router-outlet + * { flex: 1 0 auto; min-width: 0; }
  `],

})
export class MainLayoutComponent implements OnInit {
  sidebarCollapsed = signal(typeof window !== 'undefined' && window.innerWidth < 900);
  pageTitle = signal('Dashboard');
  
  private router = inject(Router);
  private settingsService = inject(SettingsService);
  ngOnInit() {
    this.settingsService.load().subscribe();
    this.updatePageTitle();
    // Update page title based on route
    this.router.events.subscribe(() => {
      this.updatePageTitle();
    });
    
  }

  toggleSidebar() {
    this.sidebarCollapsed.update(v => !v);
  }

  private updatePageTitle() {
    const url = this.router.url;
    const titles: Record<string, string> = {
      '/dashboard': 'Dashboard',
      '/events': 'Events',
      '/alerts': 'Alerts',
      '/incidents': 'Incidents',
      '/rules': 'Rules',
      '/imports': 'Log imports',
      '/reports': 'Reports',
      '/administration/users': 'Users',
      '/administration/audit-logs': 'Audit logs',
      '/administration/settings': 'Settings',
    };
    
    // Find matching title
    let title = 'Dashboard';
    for (const [route, pageTitle] of Object.entries(titles)) {
      if (url.startsWith(route)) {
        title = pageTitle;
        break;
      }
    }
    
    this.pageTitle.set(title);
  }
}