import { Booking, Resource } from './schedule.model';

export const DEMO_DATE = '2026-12-14';

export const RESOURCES: readonly Resource[] = [
  { id: 'r1', name: 'The Loft', capacity: 12, description: 'Workshop room' },
  { id: 'r2', name: 'Fern', capacity: 6, description: 'Meeting room' },
  { id: 'r3', name: 'Studio B', capacity: 4, description: 'Creative studio' },
];

export const BOOKINGS: readonly Booking[] = [
  {
    id: 'b1',
    resourceId: 'r1',
    title: 'Design workshop',
    date: DEMO_DATE,
    startMinute: 540,
    endMinute: 660,
    status: 'confirmed',
  },
  {
    id: 'b2',
    resourceId: 'r1',
    title: 'Planning session',
    date: DEMO_DATE,
    startMinute: 810,
    endMinute: 930,
    status: 'tentative',
  },
  {
    id: 'b3',
    resourceId: 'r2',
    title: 'Client introduction',
    date: DEMO_DATE,
    startMinute: 600,
    endMinute: 690,
    status: 'confirmed',
  },
  {
    id: 'b4',
    resourceId: 'r2',
    title: 'Team review',
    date: DEMO_DATE,
    startMinute: 780,
    endMinute: 870,
    status: 'confirmed',
  },
  {
    id: 'b5',
    resourceId: 'r3',
    title: 'Product photography',
    date: DEMO_DATE,
    startMinute: 690,
    endMinute: 840,
    status: 'confirmed',
  },
  {
    id: 'b6',
    resourceId: 'r2',
    title: 'Strategy discussion',
    date: '2026-12-15',
    startMinute: 570,
    endMinute: 690,
    status: 'tentative',
  },
];
