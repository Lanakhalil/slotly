export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function text(value, label, max, required = true) {
  if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > max) {
    throw new ApiError(400, label + ' must be ' + (required ? '1–' : '0–') + max + ' characters.');
  }
  return value.trim();
}

export function validateResource(input) {
  const name = text(input?.name, 'Space name', 60);
  const description = text(input?.description ?? '', 'Description', 200, false);
  const capacity = input?.capacity;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    throw new ApiError(400, 'Capacity must be an integer between 1 and 500.');
  }
  if (input.active !== undefined && typeof input.active !== 'boolean') {
    throw new ApiError(400, 'Active must be a boolean.');
  }
  return { name, description, capacity, active: input.active ?? true };
}

export function validateBooking(input) {
  const title = text(input?.title, 'Booking title', 80);
  const resourceId = text(input?.resourceId, 'Space', 100);
  const { date, startMinute, endMinute, attendees, status } = input;
  if (!validDate(date)) throw new ApiError(400, 'Select a valid booking date.');
  if (
    !Number.isInteger(startMinute) ||
    !Number.isInteger(endMinute) ||
    startMinute < 540 ||
    endMinute > 1020 ||
    startMinute >= endMinute ||
    startMinute % 30 !== 0 ||
    endMinute % 30 !== 0
  ) {
    throw new ApiError(400, 'Select a valid 30-minute time range between 09:00 and 17:00.');
  }
  if (!Number.isInteger(attendees) || attendees < 1 || attendees > 500) {
    throw new ApiError(400, 'Attendees must be a positive integer.');
  }
  if (!['confirmed', 'tentative'].includes(status))
    throw new ApiError(400, 'Select a valid status.');
  return { title, resourceId, date, startMinute, endMinute, attendees, status };
}
