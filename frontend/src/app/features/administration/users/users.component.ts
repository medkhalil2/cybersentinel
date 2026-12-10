import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { UserService } from '../../../core/services/user.service';
import { User, UserFilters } from '../../../shared/models/user.model';
import { debounceTime, finalize } from 'rxjs/operators';
import { UserDialogComponent } from './user-dialog.component';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatButtonModule, MatIconModule, MatPaginatorModule,
    MatProgressSpinnerModule, MatTooltipModule, MatMenuModule, MatDialogModule,
    MatSlideToggleModule, MatDividerModule,
  ],
  template: `
    <div class="users-page">
      <form [formGroup]="filterForm" class="toolbar" role="search">
        <label class="search">
          <mat-icon aria-hidden="true">search</mat-icon>
          <input formControlName="search" placeholder="Search users" aria-label="Search users" />
        </label>
        <select formControlName="role" aria-label="Role">
          <option value="">All roles</option>
          <option value="admin">Admin</option>
          <option value="analyst">Analyst</option>
          <option value="viewer">Viewer</option>
        </select>
        <select formControlName="isActive" aria-label="Status">
          <option value="">Active and inactive</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        <button type="button" class="ghost" (click)="clearFilters()">Clear</button>
        <span class="count mono">{{ totalUsers() }} users</span>
        <button type="button" mat-flat-button color="primary" class="primary" (click)="openUserDialog()">
          <mat-icon>person_add</mat-icon> New user
        </button>
      </form>

      @if (isLoading()) {
        <div class="state"><mat-spinner diameter="24"></mat-spinner><span>Loading users</span></div>
      } @else if (users().length === 0) {
        <div class="state"><span>No users match these filters.</span></div>
      } @else {
        <div class="table-wrap">
          <table class="dense">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last login</th>
                <th class="c-actions"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (user of users(); track user._id) {
                <tr (click)="openUserDialog(user)" [class.off]="!user.isActive">
                  <td class="name">{{ user.name }}</td>
                  <td class="mono email">{{ user.email }}</td>
                  <td class="role">{{ user.role }}</td>
                  <td (click)="$event.stopPropagation()">
                    <span class="status">
                      <mat-slide-toggle
                        [checked]="user.isActive"
                        (change)="toggleUserStatus(user, $event.checked)"
                        [disabled]="toggleLoading()"
                        [attr.aria-label]="(user.isActive ? 'Deactivate ' : 'Activate ') + user.name"
                      ></mat-slide-toggle>
                      <span class="status-label">{{ user.isActive ? 'Active' : 'Inactive' }}</span>
                    </span>
                  </td>
                  <td class="mono date">{{ user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never' }}</td>
                  <td class="c-actions" (click)="$event.stopPropagation()">
                    <button mat-icon-button [matMenuTriggerFor]="userMenu" (click)="selectedUser.set(user)" aria-label="User actions">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          [length]="totalUsers()"
          [pageSize]="pageSize()"
          [pageIndex]="currentPage() - 1"
          [pageSizeOptions]="[10, 25, 50, 100]"
          (page)="onPageChange($event)"
          showFirstLastButtons
          aria-label="Select page">
        </mat-paginator>
      }

      <mat-menu #userMenu="matMenu">
        <button mat-menu-item (click)="editUser(selectedUser())"><mat-icon>edit</mat-icon><span>Edit</span></button>
        <button mat-menu-item (click)="resetPassword(selectedUser())"><mat-icon>lock_reset</mat-icon><span>Reset password</span></button>
        @if (selectedUser()?._id !== currentUserId()) {
          <mat-divider></mat-divider>
          <button mat-menu-item (click)="deleteUser(selectedUser())"><mat-icon>person_off</mat-icon><span>Deactivate</span></button>
        }
      </mat-menu>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .users-page { padding: 16px 24px; display: flex; flex-direction: column; gap: 12px; }
    .mono { font-family: var(--font-mono); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

    .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .toolbar .search {
      display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 10px; min-width: 240px;
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
      color: var(--fg-muted);
    }
    .toolbar .search mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .toolbar .search input { flex: 1; background: none; border: 0; outline: 0; color: var(--fg-primary); font: inherit; font-size: 14px; }
    .toolbar .search:focus-within, .toolbar select:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 0; }
    .toolbar select {
      height: 36px; padding: 0 8px; font: inherit; font-size: 14px; color: var(--fg-primary);
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-button);
    }
    .ghost { height: 36px; padding: 0 10px; background: none; border: 0; color: var(--fg-secondary); font: inherit; font-size: 14px; cursor: pointer; border-radius: var(--radius-button); }
    .ghost:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .count { margin-left: auto; font-size: 13px; color: var(--fg-secondary); }
    .primary { box-shadow: none; }

    .table-wrap { background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-card); overflow-x: auto; }
    .dense { width: 100%; border-collapse: collapse; font-size: 14px; }
    .dense th { height: 36px; padding: 0 12px; text-align: left; font-weight: 500; font-size: 13px; color: var(--fg-secondary); border-bottom: 1px solid var(--border-primary); white-space: nowrap; }
    .dense td { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--border-primary); color: var(--fg-primary); }
    .dense tbody tr { cursor: pointer; }
    .dense tbody tr:last-child td { border-bottom: 0; }
    .dense tbody tr:hover { background: var(--bg-tertiary); }
    .dense tbody tr.off .name, .dense tbody tr.off .email { color: var(--fg-secondary); }
    .name { font-weight: 500; white-space: nowrap; }
    .email { font-size: 13px; color: var(--fg-secondary); }
    .role { text-transform: capitalize; }
    .date { font-size: 13px; color: var(--fg-secondary); white-space: nowrap; }
    .status { display: inline-flex; align-items: center; gap: 8px; }
    .status-label { min-width: 56px; }
    .c-actions { width: 48px; text-align: right; }

    .state { display: flex; align-items: center; justify-content: center; gap: 12px; height: 120px; color: var(--fg-secondary);
      border: 1px dashed var(--border-secondary); border-radius: var(--radius-card); }
    mat-paginator { background: transparent; }
  `],
})
export class UsersComponent implements OnInit {
  private userService = inject(UserService);
  private fb = inject(FormBuilder);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  users = signal<User[]>([]);
  isLoading = signal(false);
  toggleLoading = signal(false);
  totalUsers = signal(0);
  pageSize = signal(20);
  currentPage = signal(1);
  currentUserId = signal<string>('');
  selectedUser = signal<User | null>(null);

  filterForm: FormGroup;

  constructor() {
    this.filterForm = this.fb.group({
      search: [''],
      role: [''],
      isActive: [''],
    });
    this.filterForm.valueChanges.pipe(debounceTime(250)).subscribe(() => this.applyFilters());
  }

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.isLoading.set(true);
    
    const filters: UserFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      ...this.filterForm.value,
      isActive: this.filterForm.value.isActive === '' ? undefined : this.filterForm.value.isActive === 'true',
    };

    this.userService.getUsers(filters).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: (response) => {
        this.users.set(response.data);
        this.totalUsers.set(response.pagination.total);
        if (response.data.length > 0) {
          this.currentUserId.set(response.data[0]._id);
        }
      },
      error: () => {
        this.users.set([]);
        this.totalUsers.set(0);
      },
    });
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadUsers();
  }

  clearFilters() {
    this.filterForm.reset({
      search: '', role: '', isActive: ''
    });
  }

  onPageChange(event: any) {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadUsers();
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString();
  }

  toggleUserStatus(user: User, isActive: boolean) {
    this.toggleLoading.set(true);
    this.userService.updateStatus(user._id, isActive).subscribe({
      next: () => {
        user.isActive = isActive;
        this.snackBar.open(`User ${isActive ? 'activated' : 'deactivated'}`, 'Dismiss', { duration: 3000 });
        this.toggleLoading.set(false);
      },
      error: () => {
        this.toggleLoading.set(false);
        this.snackBar.open('Failed to update user', 'Dismiss', { duration: 3000 });
        this.loadUsers();
      },
    });
  }

  openUserDialog(user?: User) {
    this.selectedUser.set(user || null);
    this.dialog.open(UserDialogComponent, {
      data: { user: user || null },
      width: '500px',
      maxWidth: '95vw',
      panelClass: 'user-dialog',
    }).afterClosed().subscribe(result => {
      if (result) {
        this.loadUsers();
      }
    });
  }

  editUser(user: User | null) {
    if (user) this.openUserDialog(user);
  }

  resetPassword(user: User | null) {
    if (!user) return;
    this.snackBar.open('Password reset functionality would open here', 'Dismiss', { duration: 3000 });
  }

  deleteUser(user: User | null) {
    if (!user) return;
    if (confirm(`Deactivate user "${user.name}"?`)) {
      this.userService.updateStatus(user._id, false).subscribe({
        next: () => {
          this.snackBar.open('User deactivated', 'Dismiss', { duration: 3000 });
          this.loadUsers();
        },
        error: () => {
          this.snackBar.open('Failed to deactivate user', 'Dismiss', { duration: 3000 });
        },
      });
    }
  }
}