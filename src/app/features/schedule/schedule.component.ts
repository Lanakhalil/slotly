import { Component, computed, signal } from '@angular/core';
import { BOOKINGS, DEMO_DATE, RESOURCES } from './schedule-data';
import { bookingColumn, formatDate, formatTime, HOURS, shiftDate } from './schedule-utils';

@Component({
  selector: 'app-schedule',
  templateUrl: './schedule.component.html',
  styleUrl: './schedule.component.scss',
})
export class ScheduleComponent {
  protected readonly resources = RESOURCES;
  protected readonly selectedDate = signal(DEMO_DATE);
  protected readonly selectedResource = signal('all');

  protected readonly hours = HOURS;
  protected readonly formatTime = formatTime;
  protected readonly bookingColumn = bookingColumn;
  protected readonly dateLabel = computed(() => formatDate(this.selectedDate()));

  protected readonly visibleResources = computed(() => {
    const resourceId = this.selectedResource();
    return resourceId === 'all'
      ? this.resources
      : this.resources.filter((resource) => resource.id === resourceId);
  });

  protected readonly dailyBookings = computed(() => {
    const date = this.selectedDate();
    const resourceId = this.selectedResource();
    return BOOKINGS.filter(
      (booking) =>
        booking.date === date && (resourceId === 'all' || booking.resourceId === resourceId),
    );
  });

  protected readonly lanes = computed(() =>
    this.visibleResources().map((resource) => ({
      resource,
      bookings: this.dailyBookings().filter((booking) => booking.resourceId === resource.id),
    })),
  );

  protected moveDay(offset: number): void {
    this.selectedDate.update((date) => shiftDate(date, offset));
  }

  protected changeDate(date: string): void {
    if (date) this.selectedDate.set(date);
  }
}
