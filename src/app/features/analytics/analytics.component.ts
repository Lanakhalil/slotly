import { Component, computed, effect, inject, signal } from '@angular/core';
import { WorkspaceStore } from '../../core/workspace-store.service';
import { daysBetween, shiftDate, workspaceToday } from '../schedule/schedule-utils';

@Component({
  selector: 'app-analytics',
  providers: [WorkspaceStore],
  templateUrl: './analytics.component.html',
  styleUrl: './analytics.component.scss',
})
export class AnalyticsComponent {
  protected readonly store = inject(WorkspaceStore);
  protected readonly period = signal(7);
  protected readonly today = workspaceToday();
  protected readonly range = computed(() => ({
    from: shiftDate(this.today, 1 - this.period()),
    to: this.today,
  }));
  protected readonly bookings = computed(() =>
    this.store
      .bookings()
      .filter((booking) => booking.date >= this.range().from && booking.date <= this.range().to),
  );
  protected readonly active = computed(() =>
    this.bookings().filter((booking) => booking.status !== 'cancelled'),
  );
  protected readonly confirmed = computed(
    () => this.active().filter((booking) => booking.status === 'confirmed').length,
  );
  protected readonly tentative = computed(
    () => this.active().filter((booking) => booking.status === 'tentative').length,
  );
  protected readonly cancelled = computed(
    () => this.bookings().filter((booking) => booking.status === 'cancelled').length,
  );
  protected readonly hours = computed(() =>
    this.active().reduce(
      (total, booking) => total + (booking.endMinute - booking.startMinute) / 60,
      0,
    ),
  );
  protected readonly resourceMetrics = computed(() =>
    this.store.resources().map((resource) => {
      const records = this.active().filter((booking) => booking.resourceId === resource.id);
      const hours = records.reduce(
        (total, booking) => total + (booking.endMinute - booking.startMinute) / 60,
        0,
      );
      return {
        resource,
        bookings: records.length,
        hours,
        utilization: Math.min(100, Math.round((hours / (this.period() * 8)) * 100)),
      };
    }),
  );
  protected readonly daily = computed(() =>
    daysBetween(this.range().from, this.range().to).map((date) => ({
      date,
      count: this.active().filter((booking) => booking.date === date).length,
    })),
  );
  protected readonly maxDaily = computed(() =>
    Math.max(1, ...this.daily().map((day) => day.count)),
  );
  constructor() {
    effect(() => this.store.load(this.range()));
  }

  protected label(date: string): string {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date + 'T00:00:00Z'));
  }
}
