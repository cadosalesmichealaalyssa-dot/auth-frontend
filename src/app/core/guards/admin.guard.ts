import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const keys = ['user', 'currentUser', 'authUser', 'userData'];

  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const u = parsed?.user ?? parsed?.data?.user ?? parsed?.data ?? parsed;
      const role = String(u?.role ?? '').trim().toUpperCase();
      if (role === 'ADMIN') {
        return true;
      }
    } catch {}
  }

  return router.createUrlTree(['/tasks']);
};