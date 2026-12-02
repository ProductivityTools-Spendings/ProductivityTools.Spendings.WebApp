import { DatePipe } from '@angular/common';
import { Component, HostListener, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { StatusService } from '../services/status.service';

/**
 * Thin bar under the header: session (who is signed in, online/offline) on the left; the latest
 * activity message (click = history), the token refresh time and a forced refresh on the right.
 */
@Component({
  selector: 'app-status-bar',
  imports: [DatePipe],
  templateUrl: './status-bar.html',
  styleUrl: './status-bar.css',
})
export class StatusBar {
  private readonly auth = inject(AuthService);
  protected readonly status = inject(StatusService);

  protected readonly user = this.auth.user;
  protected readonly tokenRefreshTime = this.auth.tokenRefreshTime;

  protected readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  protected readonly refreshing = signal(false);
  protected readonly historyOpen = signal(false);

  @HostListener('window:online')
  protected onOnline(): void {
    this.online.set(true);
    this.status.info('Połączenie z siecią przywrócone');
  }

  @HostListener('window:offline')
  protected onOffline(): void {
    this.online.set(false);
    this.status.warn('Brak połączenia z siecią');
  }

  protected toggleHistory(event: Event): void {
    event.stopPropagation();
    this.historyOpen.update((open) => !open);
  }

  /** Close the history on any click outside of it. */
  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  protected closeHistory(): void {
    this.historyOpen.set(false);
  }

  protected async refreshToken(): Promise<void> {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.status.info('Wymuszono odświeżenie tokenu');
    try {
      await this.auth.refreshToken();
      this.status.done('Token odświeżony');
    } catch (err) {
      console.error('Failed to refresh token', err);
      this.status.fail('Nie udało się odświeżyć tokenu');
    } finally {
      this.refreshing.set(false);
    }
  }
}
