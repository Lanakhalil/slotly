import { TestBed } from '@angular/core/testing';
import { ScheduleComponent } from './schedule.component';

describe('ScheduleComponent', () => {
  async function createSchedule() {
    await TestBed.configureTestingModule({ imports: [ScheduleComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ScheduleComponent);
    fixture.detectChanges();
    return fixture;
  }
  it('renders the first day with three rooms and five bookings', async () => {
    const fixture = await createSchedule();
    expect(fixture.nativeElement.querySelectorAll('.room-label').length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('.booking').length).toBe(5);
  });
  it('updates the schedule when the next day is selected', async () => {
    const fixture = await createSchedule();
    fixture.nativeElement.querySelector('[aria-label="Next day"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('December 15');
    expect(fixture.nativeElement.querySelectorAll('.booking').length).toBe(1);
  });
  it('filters rooms and bookings together', async () => {
    const fixture = await createSchedule();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'r3';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.room-label').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.room-label').textContent).toContain('Studio B');
    expect(fixture.nativeElement.querySelectorAll('.booking').length).toBe(1);
  });
});
