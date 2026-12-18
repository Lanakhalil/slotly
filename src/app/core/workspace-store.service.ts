import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, forkJoin, Subject, switchMap, tap } from 'rxjs';
import { Booking, DateRange, Resource, Workspace } from '../features/schedule/schedule.model';
import { apiErrorMessage, ApiClient } from './api-client.service';

@Injectable()
export class WorkspaceStore {
  private readonly api = inject(ApiClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<DateRange>();
  private range?: DateRange;

  readonly resources = signal<Resource[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly workspace = signal<Workspace | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  constructor() {
    this.requests
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap((range) =>
          forkJoin({
            resources: this.api.resources(),
            bookings: this.api.bookings(range),
            workspace: this.api.workspace(),
          }).pipe(
            catchError((error: unknown) => {
              this.error.set(apiErrorMessage(error));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ resources, bookings, workspace }) => {
        this.resources.set(resources);
        this.bookings.set(bookings);
        this.workspace.set(workspace);
        this.loading.set(false);
      });
    this.api
      .changes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refresh());
  }

  load(range: DateRange): void {
    this.range = range;
    this.requests.next(range);
  }

  refresh(): void {
    if (this.range) this.requests.next(this.range);
  }
}
