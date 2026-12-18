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
