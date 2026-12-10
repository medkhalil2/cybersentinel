import { Component, inject, signal, computed, OnInit, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon' 
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { UserService } from '../../../core/services/user.service';
import { User, CreateUserRequest, UpdateUserRequest } from '../../../shared/models/user.model';

interface UserDialogData {
  user: User | null;
}

@Component({
  selector: 'app-user-dialog',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="user-dialog">
      <div class="dialog-header">
        <h1 mat-dialog-title>{{ isEditing() ? 'Edit User' : 'Create User' }}</h1>
        <button mat-icon-button (click)="close()" aria-label="Close dialog">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-dialog-content class="dialog-content">
        <form [formGroup]="userForm" (ngSubmit)="onSubmit()" class="user-form">
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Full Name</mat-label>
              <input matInput formControlName="name" placeholder="Enter full name" required />
              @if (userForm.get('name')?.hasError('required')) {
                <mat-error>Name is required</mat-error>
              }
              @if (userForm.get('name')?.hasError('minlength')) {
                <mat-error>Name must be at least 2 characters</mat-error>
              }
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" placeholder="Enter email" required />
              @if (userForm.get('email')?.hasError('required')) {
                <mat-error>Email is required</mat-error>
              }
              @if (userForm.get('email')?.hasError('email')) {
                <mat-error>Enter a valid email</mat-error>
              }
            </mat-form-field>
          </div>

          @if (!isEditing()) {
            <div class="form-row">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Password</mat-label>
                <input matInput type="password" formControlName="password" placeholder="Enter password" required />
                <mat-hint>At least 8 characters</mat-hint>
                @if (userForm.get('password')?.hasError('required')) {
                  <mat-error>Password is required</mat-error>
                }
                @if (userForm.get('password')?.hasError('minlength')) {
                  <mat-error>Password must be at least 8 characters</mat-error>
                }
              </mat-form-field>
            </div>
          }

          <div class="form-row">
            <mat-form-field appearance="outline">
              <mat-label>Role</mat-label>
              <mat-select formControlName="role" required>
                <mat-option value="admin">Admin</mat-option>
                <mat-option value="analyst">Analyst</mat-option>
                <mat-option value="viewer">Viewer</mat-option>
              </mat-select>
              @if (userForm.get('role')?.hasError('required')) {
                <mat-error>Role is required</mat-error>
              }
            </mat-form-field>
          </div>

          @if (isEditing()) {
            <div class="form-row">
              <mat-slide-toggle formControlName="isActive" color="primary">
                <span class="toggle-label">Active</span>
              </mat-slide-toggle>
            </div>
          }
        </form>
      </mat-dialog-content>

      <mat-dialog-actions align="end" class="dialog-actions">
        <button mat-button (click)="close()">Cancel</button>
        <button mat-raised-button color="primary" (click)="onSubmit()" [disabled]="userForm.invalid || isSubmitting()">
          @if (isSubmitting()) {
            <mat-spinner diameter="20"></mat-spinner>
          } @else {
            <span>{{ isEditing() ? 'Update User' : 'Create User' }}</span>
          }
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .cdk-overlay-pane.user-dialog {
      --mdc-dialog-container-shape: 12px;
      --mdc-dialog-container-elevation-shadow: none;
      --mat-form-field-container-height: 40px;
      --mat-form-field-container-vertical-padding: 8px;
      --mdc-outlined-text-field-container-shape: 4px;
    }
    .cdk-overlay-pane.user-dialog .mat-mdc-dialog-surface {
      background: var(--bg-secondary);
      border: 1px solid var(--border-secondary);
      box-shadow: none;
    }
    .user-dialog .dialog-header {
      display: flex; align-items: center; justify-content: space-between;
      height: 48px; padding: 0 8px 0 20px; border-bottom: 1px solid var(--border-primary);
    }
    .user-dialog .dialog-header h1 { margin: 0; padding: 0; font-size: 16px; font-weight: 600; color: var(--fg-primary); }
    .user-dialog .dialog-header h1::before { display: none; }
    .user-dialog .dialog-content { padding: 0; }
    .user-dialog .user-form { padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; }
    .user-dialog .form-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .user-dialog .form-row .full-width { grid-column: 1 / -1; }
    .user-dialog .toggle-label { font-size: 14px; color: var(--fg-primary); }
    .user-dialog .dialog-actions { padding: 12px 20px; border-top: 1px solid var(--border-primary); gap: 8px; }
    .user-dialog .mat-mdc-form-field-subscript-wrapper { font-size: 13px; }
  `],
})
export class UserDialogComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<UserDialogComponent>);
  private data = inject<UserDialogData>(MAT_DIALOG_DATA);
  private userService = inject(UserService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  userForm: FormGroup;
  isSubmitting = signal(false);

  isEditing = computed(() => !!this.data.user);

  constructor() {
    this.userForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.minLength(8)]],
      role: ['analyst', Validators.required],
      isActive: [true],
    });
  }

  ngOnInit() {
    if (this.data.user) {
      const user = this.data.user;
      this.userForm.patchValue({
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      });
      // Password not required for editing
      this.userForm.get('password')?.clearValidators();
      this.userForm.get('password')?.updateValueAndValidity();
    }
  }

  onSubmit() {
    if (this.userForm.invalid) return;
    
    this.isSubmitting.set(true);
    
    const formValue = this.userForm.value;
    const request = this.isEditing() 
      ? this.userService.updateUser(this.data.user!._id, {
          name: formValue.name,
          email: formValue.email,
          role: formValue.role,
          isActive: formValue.isActive,
        })
      : this.userService.createUser({
          name: formValue.name,
          email: formValue.email,
          password: formValue.password,
          role: formValue.role,
          isActive: formValue.isActive,
        });

    request.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.snackBar.open(this.isEditing() ? 'User updated' : 'User created', 'Dismiss', { duration: 3000 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.snackBar.open(err.error?.error || 'Failed to save user', 'Dismiss', { duration: 3000 });
      },
    });
  }

  close() {
    this.dialogRef.close(false);
  }
}