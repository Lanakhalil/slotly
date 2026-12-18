import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, NEVER } from 'rxjs';
import { ScheduleComponent } from './schedule.component';
import { ApiClient } from '../../core/api-client.service';
import { SessionService, User } from '../../core/session.service';
import { Booking, Resource, Workspace, DateRange } from './schedule.model';
import { shiftDate, workspaceToday } from './schedule-utils';

describe('ScheduleComponent', () => {
  const date = workspaceToday();
  const resources: Resource[] = [
    { id: 'r1', name: 'The Loft', description: '', capacity: 12, active: true },
    { id: 'r2', name: 'Fern', description: '', capacity: 6, active: true },
  ];
  const bookings: Booking[] = [
    {
      id: '1',
      resourceId: 'r1',
      userId: 'u1',
      ownerName: 'Member',
      date,
      title: 'Workshop',
      startMinute: 540,
      endMinute: 660,
      attendees: 3,
      status: 'confirmed',
    },
    {
      id: '2',
      resourceId: 'r2',
      userId: 'u1',
      ownerName: 'Member',
      date,
      title: 'Review',
      startMinute: 600,
      endMinute: 690,
      attendees: 2,
      status: 'tentative',
    },
    {
      id: '3',
      resourceId: 'r2',
      userId: 'u1',
      ownerName: 'Member',
      date: shiftDate(date, 1),
      title: 'Planning',
      startMinute: 600,
      endMinute: 690,
      attendees: 2,
      status: 'confirmed',
    },
  ];
  async function createSchedule() {
    const workspace: Workspace = {
      name: 'Studio North',
      timeZone: 'Europe/London',
      today: date,
      openingMinute: 540,
      closingMinute: 1020,
    };
    await TestBed.configureTestingModule({
      imports: [ScheduleComponent],
      providers: [
        {
          provide: ApiClient,
          useValue: {
            resources: () => of(resources),
            workspace: () => of(workspace),
            bookings: (range: DateRange) =>
              of(bookings.filter((b) => b.date >= range.from && b.date <= range.to)),
            changes: () => NEVER,
          },
        },
        {
          provide: SessionService,
          useValue: {
            user: signal<User>({
              id: 'u1',
              name: 'Member',
              email: 'member@example.test',
              role: 'member',
            }),
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ScheduleComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('renders the initial day with two spaces and two bookings', async () => {
    const fixture = await createSchedule();
    expect(fixture.nativeElement.querySelectorAll('.room-label').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.booking').length).toBe(2);
  });
  it('loads another day when navigating forward', async () => {
    const fixture = await createSchedule();
    fixture.nativeElement.querySelector('[aria-label="Next period"]').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const entries = fixture.nativeElement.querySelectorAll('.booking');
    expect(entries.length).toBe(1);
    expect(entries[0].textContent).toContain('Planning');
  });
  it('filters rooms and bookings together', async () => {
    const fixture = await createSchedule();
    const select = fixture.nativeElement.querySelector(
      '[aria-label="Space filter"]',
    ) as HTMLSelectElement;
    select.value = 'r2';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.room-label').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.booking').textContent).toContain('Review');
  });
  it('opens a booking editor', async () => {
    const fixture = await createSchedule();
    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('New booking'));
    button?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-booking-editor')).toBeTruthy();
  });
});
