import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, throwError, map, of } from 'rxjs';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'analyst' | 'viewer';
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

// Tokens are delivered as httpOnly cookies and are deliberately not part of
// the response body, so they are not readable here.
export interface LoginResponse {
  user: User;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly API_URL = '/api/v1/auth';
  
  // Signals for reactive state
  private _user = signal<User | null>(null);
  private _isLoading = signal(false);
  
  // Computed values
  user = computed(() => this._user());
  isAuthenticated = computed(() => !!this._user());
  isLoading = computed(() => this._isLoading());
  isAdmin = computed(() => this._user()?.role === 'admin');
  isAnalyst = computed(() => ['admin', 'analyst'].includes(this._user()?.role || ''));
  isViewer = computed(() => this._user()?.role === 'viewer');

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  // Initialize auth state from server
  initialize(): Observable<User> {
    this._isLoading.set(true);
    return this.http.get<ApiResponse<User>>(`${this.API_URL}/me`).pipe(
      map((response) => response.data),
      tap((user: User) => this._user.set(user)),
      catchError((err: unknown) => {
        this._user.set(null);
        return throwError(() => err);
      }),
      tap(() => this._isLoading.set(false))
    );
  }

  // Login
  login(credentials: LoginRequest): Observable<LoginResponse> {
    this._isLoading.set(true);
    return this.http.post<ApiResponse<LoginResponse>>(`${this.API_URL}/login`, credentials).pipe(
      map((response) => response.data),
      tap((response: LoginResponse) => {
        this._user.set(response.user);
        this._isLoading.set(false);
      }),
      catchError((err: unknown) => {
        this._isLoading.set(false);
        return throwError(() => err);
      })
    );
  }

  // Logout. The local session ends even when the server cannot be reached.
  logout(): Observable<void> {
    return this.http.post<void>(`${this.API_URL}/logout`, {}).pipe(
      catchError(() => of(undefined)),
      tap(() => this.endSession()),
      map(() => undefined)
    );
  }

  // Refresh token (new cookies are set by the server)
  refreshToken(): Observable<unknown> {
    return this.http.post<unknown>(`${this.API_URL}/refresh`, {}).pipe(
      catchError((err: unknown) => {
        this._user.set(null);
        this.router.navigate(['/login']);
        return throwError(() => err);
      })
    );
  }

  // Change password. The server revokes the session, so skip the logout call.
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http
      .post<void>(`${this.API_URL}/change-password`, { currentPassword, newPassword, confirmPassword: newPassword })
      .pipe(tap(() => this.endSession()));
  }

  private endSession() {
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  // Check permission
  hasRole(roles: string[]): boolean {
    const user = this._user();
    return user ? roles.includes(user.role) : false;
  }

  // Check if user can access resource
  canAccess(requiredRoles: string[]): boolean {
    return this.hasRole(requiredRoles);
  }
}