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
