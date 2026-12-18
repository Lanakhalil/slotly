import { bookingColumn, formatDate, formatTime, shiftDate } from './schedule-utils';

describe('schedule dates and times', () => {
  it('advances across month and year boundaries', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2027-01-01', -1)).toBe('2026-12-31');
  });
  it('formats calendar dates without shifting the day', () => {
    expect(formatDate('2026-12-14')).toBe('Monday, December 14, 2026');
  });
  it('converts minutes into time labels and half-hour columns', () => {
    expect(formatTime(570)).toBe('09:30');
    expect(bookingColumn(540)).toBe(1);
    expect(bookingColumn(1020)).toBe(17);
  });
});

import { calendarRange, daysBetween, overlaps } from './schedule-utils';

describe('calendar ranges and booking overlap', () => {
  const original = { resourceId: 'r1', date: '2026-12-18', startMinute: 540, endMinute: 600 };
  it('uses Monday as the beginning of the week and includes complete weeks in month view', () => {
    expect(calendarRange('2026-12-18', 'week')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    const range = calendarRange('2026-12-18', 'month');
    expect(range).toEqual({ from: '2026-11-30', to: '2027-01-03' });
    expect(daysBetween(range.from, range.to).length).toBe(35);
  });
  it('rejects overlapping intervals but allows adjacent bookings and separate spaces', () => {
    expect(overlaps(original, { ...original, startMinute: 570, endMinute: 630 })).toBe(true);
    expect(overlaps(original, { ...original, startMinute: 600, endMinute: 660 })).toBe(false);
    expect(overlaps(original, { ...original, resourceId: 'r2' })).toBe(false);
  });
});
