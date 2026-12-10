import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService, User } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="login-container">
      <main class="panel">
        <div class="brand">
          <span class="mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/></svg>
          </span>
          <div>
            <h1>CyberSentinel</h1>
            <p>Sign in to the security monitoring platform</p>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="error-message" role="alert" aria-live="assertive">
            <mat-icon aria-hidden="true">error_outline</mat-icon>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="login-form">
          <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="email" required />
            @if (loginForm.get('email')?.hasError('required')) {
              <mat-error>Email is required</mat-error>
            }
            @if (loginForm.get('email')?.hasError('email')) {
              <mat-error>Enter a valid email</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
            <mat-label>Password</mat-label>
            <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="password" autocomplete="current-password" required />
            <button mat-icon-button matSuffix type="button" (click)="hidePassword.set(!hidePassword())" [attr.aria-label]="hidePassword() ? 'Show password' : 'Hide password'" [attr.aria-pressed]="!hidePassword()">
              <mat-icon aria-hidden="true">{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (loginForm.get('password')?.hasError('required')) {
              <mat-error>Password is required</mat-error>
            }
            @if (loginForm.get('password')?.hasError('minlength')) {
              <mat-error>Password must be at least 8 characters</mat-error>
            }
          </mat-form-field>

          <mat-checkbox formControlName="rememberMe">Remember me</mat-checkbox>

          <button mat-flat-button color="primary" type="submit" class="full-width submit-btn" [disabled]="loginForm.invalid || isLoading()" [attr.aria-busy]="isLoading()">
            @if (isLoading()) {
              <mat-spinner diameter="18"></mat-spinner>
            } @else {
              <span>Sign in</span>
            }
          </button>
        </form>

        <p class="hint">Demo: admin&#64;cybersentinel.local / <span class="mono">AdminPass123!</span></p>
      </main>
    </div>
  `,
  styles: [`
    .login-container { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--bg-primary); }
    .panel {
      width: 100%; max-width: 380px; box-sizing: border-box; padding: 24px;
      background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: 8px;
    }
    .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
    .mark { width: 36px; height: 36px; border-radius: 8px; display: grid; place-items: center; border: 1px solid var(--border-secondary); color: var(--fg-primary); flex-shrink: 0; }
    h1 { margin: 0; font-size: 16px; font-weight: 600; color: var(--fg-primary); }
    .brand p { margin: 2px 0 0; font-size: 14px; color: var(--fg-secondary); }
    .login-form { display: flex; flex-direction: column; gap: 12px; }
    .full-width { width: 100%; }
    .submit-btn { height: 36px; border-radius: 4px; margin-top: 4px; }
    .error-message {
      display: flex; align-items: flex-start; gap: 8px; margin-bottom: 12px; padding: 8px 12px; font-size: 14px;
      color: var(--fg-primary); background: var(--bg-primary); border: 1px solid var(--severity-critical, var(--border-secondary)); border-radius: 6px;
    }
    .error-message mat-icon { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; color: var(--severity-critical, var(--fg-primary)); }
    .hint { margin: 16px 0 0; padding-top: 12px; border-top: 1px solid var(--border-primary); font-size: 13px; color: var(--fg-secondary); }
    .mono { font-family: var(--font-mono); }
  `],
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  hidePassword = signal(true);
  isLoading = signal(false);
  errorMessage = signal('');

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  constructor() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      rememberMe: [false],
    });
  }

  ngOnInit() {
    // Check if already authenticated
    this.authService.initialize().subscribe({
      next: (user: User) => {
        if (this.authService.isAuthenticated()) {
          this.router.navigate(['/dashboard']);
        }
      },
      error: () => {
        // Not authenticated, stay on login page
      },
    });
  }

  onSubmit() {
    if (this.loginForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    const { email, password, rememberMe } = this.loginForm.value;

    this.authService.login({ email, password, rememberMe }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        const error = err as { error?: { error?: string } };
        this.errorMessage.set(error.error?.error || 'Login failed. Please check your credentials.');
      },
    });
  }
}