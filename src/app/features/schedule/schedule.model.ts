export interface Resource {
  id: string;
  name: string;
  capacity: number;
  description: string;
}

export type BookingStatus = 'confirmed' | 'tentative';

export interface Booking {
  id: string;
  resourceId: string;
  title: string;
  date: string;
  startMinute: number;
  endMinute: number;
  status: BookingStatus;
}
