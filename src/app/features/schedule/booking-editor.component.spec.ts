import { FormControl, FormGroup } from '@angular/forms';
import { validTimeRange } from './booking-editor.component';

describe('booking form time validation', () => {
  const form = (start: number, end: number) =>
    new FormGroup({ startMinute: new FormControl(start), endMinute: new FormControl(end) });
  it('allows a valid 30-minute slot', () => expect(validTimeRange(form(540, 570))).toBeNull());
  it('rejects reversed, off-grid, and out-of-hours ranges', () => {
    expect(validTimeRange(form(600, 540))).toEqual({ timeRange: true });
    expect(validTimeRange(form(541, 570))).toEqual({ timeRange: true });
    expect(validTimeRange(form(510, 540))).toEqual({ timeRange: true });
  });
});
