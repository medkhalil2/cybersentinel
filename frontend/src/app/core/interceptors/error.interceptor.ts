import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snackBar = inject(MatSnackBar);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (req.url.includes('/auth/me')) {
        return throwError(() => error);
      }

      if (req.url.includes('/auth/login') || req.url.includes('/auth/refresh')) {
        return throwError(() => error);
      }

      let message = 'An unexpected error occurred';
      let action = 'Dismiss';

      if (error.error instanceof ErrorEvent) {
        // Client-side error
        message = `Network error: ${error.error.message}`;
      } else {
        // Server-side error
        switch (error.status) {
          case 400:
            message = error.error?.error || 'Invalid request';
            if (error.error?.details) {
              message += ': ' + error.error.details.map((d: any) => d.message).join(', ');
            }
            break;
          case 401:
            message = 'Session expired. Please log in again.';
            router.navigate(['/login']);
            break;
          case 403:
            message = 'You do not have permission to perform this action';
            break;
          case 404:
            message = 'Resource not found';
            break;
          case 409:
            message = error.error?.error || 'Resource conflict';
            break;
          case 422:
            message = error.error?.error || 'Validation failed';
            break;
          case 429:
            message = error.error?.error || 'Too many requests. Please try again later.';
            break;
          case 500:
            message = 'Server error. Please try again later.';
            break;
          case 503:
            message = 'Service temporarily unavailable';
            break;
          default:
            message = error.error?.error || `Error ${error.status}`;
        }
      }

      // Show error notification
      snackBar.open(message, action, {
        duration: error.status >= 500 ? 10000 : 5000,
        panelClass: ['error-snackbar'],
        horizontalPosition: 'end',
        verticalPosition: 'top',
      });

      return throwError(() => error);
    })
  );
};