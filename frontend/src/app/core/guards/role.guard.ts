import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { map, take } from 'rxjs/operators';

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const decide = (user: unknown) => {
      if (user && authService.hasRole(allowedRoles)) {
        return true;
      }
      router.navigate(['/dashboard']);
      return false;
    };

    // Reuse the session loaded by authGuard instead of calling /auth/me on
    // every navigation.
    const cached = authService.user();
    if (cached) return decide(cached);

    return authService.initialize().pipe(map(decide), take(1));
  };
};