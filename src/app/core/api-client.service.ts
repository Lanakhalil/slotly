import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Booking,
  BookingInput,
  DateRange,
  Resource,
  ResourceInput,
  Workspace,
} from '../features/schedule/schedule.model';

export function apiErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (typeof error.error?.message === 'string') return error.error.message;
    if (!error.status) return 'Unable to reach the server. Check your connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  workspace() {
    return this.http.get<Workspace>('/api/workspace');
  }
  config() {
    return this.http.get<{ demo: boolean }>('/api/public-config');
  }
  resources() {
    return this.http.get<Resource[]>('/api/resources');
  }
  bookings(range: DateRange) {
    return this.http.get<Booking[]>('/api/bookings', { params: { ...range } });
  }
  createBooking(input: BookingInput) {
    return this.http.post<Booking>('/api/bookings', input);
  }
  updateBooking(id: string, input: BookingInput) {
    return this.http.patch<Booking>('/api/bookings/' + id, input);
  }
  cancelBooking(id: string) {
    return this.http.delete<void>('/api/bookings/' + id);
  }
  createResource(input: ResourceInput) {
    return this.http.post<Resource>('/api/resources', input);
  }
  updateResource(id: string, input: ResourceInput) {
    return this.http.patch<Resource>('/api/resources/' + id, input);
  }

  changes(): Observable<void> {
    return new Observable<void>((subscriber) => {
      if (typeof EventSource === 'undefined') return;
      const source = new EventSource('/api/events');
      const change = () => subscriber.next();
      source.addEventListener('change', change);
      // Refresh after a reconnect to recover changes missed while offline.
      source.addEventListener('open', change);
      return () => source.close();
    });
  }
}
