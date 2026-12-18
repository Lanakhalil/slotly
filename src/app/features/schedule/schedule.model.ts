export interface Resource {
  id: string;
  name: string;
  capacity: number;
  description: string;
  active: boolean;
}

export type ResourceInput = Omit<Resource, 'id'>;

export type BookingStatus = 'confirmed' | 'tentative' | 'cancelled';

export interface Booking {
  id: string;
  resourceId: string;
  userId: string;
  ownerName: string;
  title: string;
  date: string;
  startMinute: number;
  endMinute: number;
  attendees: number;
  status: BookingStatus;
}

export type BookingInput = Omit<Booking, 'id' | 'userId' | 'ownerName' | 'status'> & {
  status: Exclude<BookingStatus, 'cancelled'>;
};

export interface Workspace {
  name: string;
  timeZone: string;
  today: string;
  openingMinute: number;
  closingMinute: number;
}

export type CalendarView = 'day' | 'week' | 'month';

export interface DateRange {
  from: string;
  to: string;
}
