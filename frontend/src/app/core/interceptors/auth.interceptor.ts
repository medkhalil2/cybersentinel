import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../auth/auth.service';
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from 'rxjs';

// Auth endpoints answer 401 for ordinary reasons (bad password, no session),
// so a refresh-and-retry would only loop.
const NO_REFRESH = ['/auth/login', '/auth/refresh', '/auth/logout'];

// One refresh serves every request that hits 401 while it is in flight.
let refreshInFlight: Observable<unknown> | null = null;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  // Cookies carry the session. The custom header is the CSRF defence: the
  // API rejects state-changing requests without it.
  const authReq = req.clone({
    withCredentials: true,
    setHeaders: { 'X-Requested-With': 'XMLHttpRequest' },
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401 || NO_REFRESH.some((path) => req.url.includes(path))) {
        return throwError(() => error);
      }

      // refreshToken() clears the session and routes to /login when it fails.
      refreshInFlight ??= authService.refreshToken().pipe(
        finalize(() => (refreshInFlight = null)),
        shareReplay(1)
      );
      return refreshInFlight.pipe(switchMap(() => next(authReq)));
    })
  );
};
