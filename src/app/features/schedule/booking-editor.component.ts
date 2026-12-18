import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Booking, BookingInput, Resource } from './schedule.model';
import {
  CLOSING_MINUTE,
  formatTime,
  OPENING_MINUTE,
  overlaps,
  SLOT_MINUTES,
} from './schedule-utils';

export function validTimeRange(control: AbstractControl): ValidationErrors | null {
  const start = control.get('startMinute')?.value;
  const end = control.get('endMinute')?.value;
  return Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= OPENING_MINUTE &&
    end <= CLOSING_MINUTE &&
    start < end &&
    start % SLOT_MINUTES === 0 &&
    end % SLOT_MINUTES === 0
    ? null
    : { timeRange: true };
}

@Component({
  selector: 'app-booking-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './booking-editor.component.html',
  styleUrl: './booking-editor.component.scss',
})
export class BookingEditorComponent {
  readonly draft = input.required<BookingInput>();
  readonly bookingId = input<string | null>(null);
  readonly resources = input.required<Resource[]>();
  readonly bookings = input<Booking[]>([]);
  readonly pending = input(false);
  readonly serverError = input('');
  readonly saved = output<BookingInput>();
  readonly closed = output<void>();
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly error = signal('');
  protected readonly availableResources = computed(() =>
    this.resources().filter((resource) => resource.active),
  );
  protected readonly formatTime = formatTime;
  protected readonly times = Array.from(
    { length: 17 },
    (_, index) => OPENING_MINUTE + index * SLOT_MINUTES,
  );
  protected readonly form = this.fb.group(
    {
      title: ['', [Validators.required, Validators.maxLength(80)]],
      resourceId: ['', Validators.required],
      date: ['', Validators.required],
      startMinute: [OPENING_MINUTE, Validators.required],
      endMinute: [OPENING_MINUTE + SLOT_MINUTES, Validators.required],
      attendees: [1, [Validators.required, Validators.min(1), Validators.max(500)]],
      status: this.fb.control<BookingInput['status']>('confirmed', Validators.required),
    },
    { validators: validTimeRange },
  );

  constructor() {
    effect(() => {
      this.form.reset(this.draft());
      this.error.set('');
    });
  }

  protected submit(): void {
    this.error.set('');
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Complete the required fields and choose a valid time range.');
      return;
    }
    const input = this.form.getRawValue();
    input.title = input.title.trim();
    if (!input.title) {
      this.error.set('Enter a booking title.');
      return;
    }
    if (!Number.isInteger(input.attendees)) {
      this.error.set('Enter a whole number of attendees.');
      return;
    }
    const room = this.availableResources().find((resource) => resource.id === input.resourceId);
    if (!room || input.attendees > room.capacity) {
      this.error.set('Choose an available space with sufficient capacity.');
      return;
    }
    if (
      this.bookings().some(
        (booking) =>
          booking.id !== this.bookingId() &&
          booking.status !== 'cancelled' &&
          overlaps(input, booking),
      )
    ) {
      this.error.set('This space already has a booking during that time.');
      return;
    }
    this.saved.emit(input);
  }
}
