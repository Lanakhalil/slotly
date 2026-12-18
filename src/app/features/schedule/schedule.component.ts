import { Component, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient, apiErrorMessage } from '../../core/api-client.service';
import { SessionService } from '../../core/session.service';
import { WorkspaceStore } from '../../core/workspace-store.service';
import { Booking, BookingInput, CalendarView } from './schedule.model';
import { BookingEditorComponent } from './booking-editor.component';
import {
  bookingColumn,
  calendarRange,
  CLOSING_MINUTE,
  daysBetween,
  formatDate,
  formatTime,
  HOURS,
  OPENING_MINUTE,
  shiftDate,
  shiftMonth,
  SLOT_COUNT,
  SLOT_MINUTES,
  workspaceToday,
} from './schedule-utils';

@Component({
  selector: 'app-schedule',
  imports: [BookingEditorComponent],
  providers: [WorkspaceStore],
  templateUrl: './schedule.component.html',
  styleUrl: './schedule.component.scss',
})
export class ScheduleComponent {
  protected readonly store = inject(WorkspaceStore);
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionService);
  protected readonly selectedDate = signal(workspaceToday());
  protected readonly selectedResource = signal('all');
  protected readonly view = signal<CalendarView>('day');
  protected readonly views: CalendarView[] = ['day', 'week', 'month'];
  protected readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly range = computed(() => calendarRange(this.selectedDate(), this.view()));
  protected readonly editor = signal<BookingInput | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly selectedBooking = signal<Booking | null>(null);
  protected readonly cancelling = signal(false);
  protected readonly pending = signal(false);
  protected readonly saveError = signal('');
  protected readonly notice = signal('');
  protected readonly draggedId = signal<string | null>(null);
  protected readonly hours = HOURS;
  protected readonly formatTime = formatTime;
  protected readonly bookingColumn = bookingColumn;
  protected readonly formatDate = formatDate;
  protected readonly dateLabel = computed(() => {
    const date = this.selectedDate();
    if (this.view() === 'day') return formatDate(date);
    if (this.view() === 'month')
      return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(date + 'T00:00:00Z'));
    const range = this.range();
    return this.shortDate(range.from) + ' – ' + this.shortDate(range.to);
  });

  protected readonly visibleResources = computed(() =>
    this.store
      .resources()
      .filter(
        (room) =>
          (room.active ||
            this.store
              .bookings()
              .some(
                (booking) => booking.resourceId === room.id && booking.status !== 'cancelled',
              )) &&
          (this.selectedResource() === 'all' || this.selectedResource() === room.id),
      ),
  );
  protected readonly visibleBookings = computed(() =>
    this.store
      .bookings()
      .filter(
        (booking) =>
          booking.status !== 'cancelled' &&
          booking.date >= this.range().from &&
          booking.date <= this.range().to &&
          (this.selectedResource() === 'all' || this.selectedResource() === booking.resourceId),
      ),
  );
  protected readonly lanes = computed(() =>
    this.visibleResources().map((resource) => ({
      resource,
      bookings: this.visibleBookings().filter((booking) => booking.resourceId === resource.id),
    })),
  );
  protected readonly days = computed(() =>
    daysBetween(this.range().from, this.range().to).map((date) => ({
      date,
      bookings: this.visibleBookings().filter((booking) => booking.date === date),
    })),
  );

  constructor() {
    effect(() => this.store.load(this.range()));
  }

  protected shortDate(date: string): string {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date + 'T00:00:00Z'));
  }

  protected resourceName(id: string): string {
    return this.store.resources().find((room) => room.id === id)?.name ?? 'Space';
  }

  protected movePeriod(offset: number): void {
    this.selectedDate.update((date) =>
      this.view() === 'month'
        ? shiftMonth(date, offset)
        : shiftDate(date, this.view() === 'week' ? offset * 7 : offset),
    );
    this.selectedBooking.set(null);
  }
  protected changeDate(date: string): void {
    if (date) {
      this.selectedDate.set(date);
      this.selectedBooking.set(null);
    }
  }
  protected showDay(date: string): void {
    this.selectedDate.set(date);
    this.view.set('day');
  }
  protected changeView(view: CalendarView): void {
    this.view.set(view);
    this.selectedBooking.set(null);
  }
  protected canEdit(booking: Booking): boolean {
    const user = this.session.user();
    return Boolean(user && (user.role === 'admin' || user.id === booking.userId));
  }
  protected openBooking(booking: Booking): void {
    this.selectedBooking.set(booking);
    this.cancelling.set(false);
    this.saveError.set('');
    this.notice.set('');
  }
  protected startBooking(): void {
    this.selectedBooking.set(null);
    this.editingId.set(null);
    this.saveError.set('');
    this.notice.set('');
    const room =
      this.visibleResources().find((resource) => resource.active) ??
      this.store.resources().find((resource) => resource.active);
    this.editor.set({
      title: '',
      resourceId: room?.id ?? '',
      date: this.selectedDate(),
      startMinute: 540,
      endMinute: 600,
      attendees: 1,
      status: 'confirmed',
    });
  }
  protected editBooking(booking: Booking): void {
    if (!this.canEdit(booking) || booking.status === 'cancelled') return;
    this.selectedBooking.set(null);
    this.editingId.set(booking.id);
    this.saveError.set('');
    this.notice.set('');
    const { title, resourceId, date, startMinute, endMinute, attendees, status } = booking;
    this.editor.set({ title, resourceId, date, startMinute, endMinute, attendees, status });
  }
  protected closeEditor(): void {
    this.editor.set(null);
    this.editingId.set(null);
    this.saveError.set('');
  }

  protected async save(input: BookingInput): Promise<void> {
    if (this.pending()) return;
    await this.mutate(async () => {
      const id = this.editingId();
      await firstValueFrom(id ? this.api.updateBooking(id, input) : this.api.createBooking(input));
      this.selectedDate.set(input.date);
      this.selectedResource.set('all');
      this.closeEditor();
      this.notice.set(id ? 'Booking updated.' : 'Booking created.');
    });
  }

  protected async cancel(booking: Booking): Promise<void> {
    if (!this.canEdit(booking) || this.pending()) return;
    await this.mutate(async () => {
      await firstValueFrom(this.api.cancelBooking(booking.id));
      this.selectedBooking.set(null);
      this.cancelling.set(false);
      this.notice.set('Booking cancelled.');
    });
  }

  protected dragStart(event: DragEvent, booking: Booking): void {
    if (!this.canEdit(booking) || this.pending()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('text/plain', booking.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    this.draggedId.set(booking.id);
  }
  protected allowDrop(event: DragEvent): void {
    if (this.draggedId()) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    }
  }
  protected async drop(event: DragEvent, resourceId: string): Promise<void> {
    event.preventDefault();
    const id = this.draggedId();
    this.draggedId.set(null);
    const booking = this.visibleBookings().find((item) => item.id === id);
    if (!booking || !this.canEdit(booking) || booking.status === 'cancelled' || this.pending())
      return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const duration = booking.endMinute - booking.startMinute;
    const slot = Math.max(
      0,
      Math.min(SLOT_COUNT - 1, Math.floor(((event.clientX - rect.left) / rect.width) * SLOT_COUNT)),
    );
    const startMinute = Math.min(CLOSING_MINUTE - duration, OPENING_MINUTE + slot * SLOT_MINUTES);
    const input: BookingInput = {
      title: booking.title,
      resourceId,
      date: booking.date,
      startMinute,
      endMinute: startMinute + duration,
      attendees: booking.attendees,
      status: booking.status,
    };
    await this.mutate(async () => {
      await firstValueFrom(this.api.updateBooking(booking.id, input));
      this.notice.set('Booking moved.');
    });
  }

  private async mutate(action: () => Promise<void>): Promise<void> {
    this.pending.set(true);
    this.saveError.set('');
    this.notice.set('');
    try {
      await action();
      this.store.refresh();
    } catch (error) {
      this.saveError.set(apiErrorMessage(error));
    } finally {
      this.pending.set(false);
    }
  }
}
