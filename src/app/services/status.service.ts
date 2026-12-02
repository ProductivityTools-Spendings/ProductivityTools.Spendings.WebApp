import { Injectable, signal } from '@angular/core';

export type StatusType = 'pending' | 'success' | 'error' | 'warn' | 'info';

export interface StatusEntry {
  id: number;
  message: string;
  type: StatusType;
  timestamp: Date;
  /** Set once a {@link StatusService.start started} operation completes. */
  durationMs?: number;
}

const MAX_HISTORY = 50;

/**
 * Activity log shown in the status bar under the header: the latest message plus a short history
 * (API calls with their duration, token refreshes, ...).
 */
@Injectable({ providedIn: 'root' })
export class StatusService {
  /** Latest message; null = nothing happened yet. */
  readonly current = signal<StatusEntry | null>(null);
  /** Newest first, at most {@link MAX_HISTORY} entries. */
  readonly history = signal<StatusEntry[]>([]);

  private counter = 0;
  private readonly startTimes = new Map<number, number>();

  /** Starts a timed operation; pass the returned id to {@link success} or {@link error}. */
  start(message: string): number {
    const id = this.add(message, 'pending');
    this.startTimes.set(id, performance.now());
    return id;
  }

  success(id: number, message: string): void {
    this.complete(id, message, 'success');
  }

  error(id: number, message: string): void {
    this.complete(id, message, 'error');
  }

  info(message: string): void {
    this.add(message, 'info');
  }

  warn(message: string): void {
    this.add(message, 'warn');
  }

  /** One-off (not timed) error. */
  fail(message: string): void {
    this.add(message, 'error');
  }

  /** One-off (not timed) success. */
  done(message: string): void {
    this.add(message, 'success');
  }

  clearHistory(): void {
    this.history.set([]);
  }

  private add(message: string, type: StatusType): number {
    const entry: StatusEntry = { id: ++this.counter, message, type, timestamp: new Date() };
    this.current.set(entry);
    this.history.update((h) => [entry, ...h].slice(0, MAX_HISTORY));
    return entry.id;
  }

  private complete(id: number, message: string, type: StatusType): void {
    const startedAt = this.startTimes.get(id);
    this.startTimes.delete(id);
    const entry: StatusEntry = {
      id,
      message,
      type,
      timestamp: new Date(),
      durationMs: startedAt === undefined ? undefined : Math.round(performance.now() - startedAt),
    };
    this.current.set(entry);
    // replace the pending entry in place, so one operation stays one history row
    this.history.update((h) =>
      h.some((e) => e.id === id) ? h.map((e) => (e.id === id ? entry : e)) : h,
    );
  }
}
