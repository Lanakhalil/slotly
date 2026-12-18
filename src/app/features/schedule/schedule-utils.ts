import type { Booking, CalendarView, DateRange } from './schedule.model';

export const OPENING_MINUTE = 9 * 60;
export const CLOSING_MINUTE = 17 * 60;
export const SLOT_MINUTES = 30;
export const SLOT_COUNT = (CLOSING_MINUTE - OPENING_MINUTE) / SLOT_MINUTES;

export const HOURS = Array.from({ length: 8 }, (_, index) => index + 9);

export function shiftDate(date: string, offset: number): string {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
}

export function formatTime(minute: number): string {
  const hour = Math.floor(minute / 60);
  return String(hour).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

export function bookingColumn(minute: number): number {
  return (minute - OPENING_MINUTE) / SLOT_MINUTES + 1;
}

export function workspaceToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return [part('year'), part('month'), part('day')].join('-');
}

export function startOfWeek(date: string): string {
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
  return shiftDate(date, -((weekday + 6) % 7));
}

export function endOfMonth(date: string): string {
  const value = new Date(date.slice(0, 7) + '-01T00:00:00Z');
  value.setUTCMonth(value.getUTCMonth() + 1, 0);
  return value.toISOString().slice(0, 10);
}

export function shiftMonth(date: string, offset: number): string {
  const value = new Date(date.slice(0, 7) + '-01T00:00:00Z');
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): string[] {
  const count = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, index) => shiftDate(from, index));
}

export function calendarRange(date: string, view: CalendarView): DateRange {
  if (view === 'day') return { from: date, to: date };
  const from = startOfWeek(view === 'month' ? date.slice(0, 7) + '-01' : date);
  const to = view === 'week' ? shiftDate(from, 6) : shiftDate(startOfWeek(endOfMonth(date)), 6);
  return { from, to };
}

export function overlaps(
  first: Pick<Booking, 'resourceId' | 'date' | 'startMinute' | 'endMinute'>,
  second: Pick<Booking, 'resourceId' | 'date' | 'startMinute' | 'endMinute'>,
): boolean {
  return (
    first.resourceId === second.resourceId &&
    first.date === second.date &&
    first.startMinute < second.endMinute &&
    second.startMinute < first.endMinute
  );
}
