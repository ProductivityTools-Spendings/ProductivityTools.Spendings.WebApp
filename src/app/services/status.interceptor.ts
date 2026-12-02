import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { StatusService } from './status.service';

/** Reports every WebApi call (with its duration) to the status bar. */
export const statusInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const status = inject(StatusService);
  const path = req.url.slice(environment.apiUrl.length).split('?')[0];
  const label = `${req.method} ${path}`;
  const id = status.start(`${label}…`);

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) status.success(id, label);
      },
      error: (err: unknown) => status.error(id, `${label} – ${describeError(err)}`),
    }),
  );
};

function describeError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'brak połączenia z API';
    const message = typeof err.error?.message === 'string' ? err.error.message : err.statusText;
    return message ? `${err.status} ${message}` : `${err.status}`;
  }
  return err instanceof Error ? err.message : 'błąd';
}
