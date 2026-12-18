import { test, expect } from '@playwright/test';

test('administrator manages bookings, calendar views and spaces', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Administrator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Space schedule' })).toBeVisible();
  await expect(page.locator('.booking')).toHaveCount(5);

  await page.getByRole('button', { name: /^week$/i }).click();
  await expect(page.locator('.calendar-day')).toHaveCount(7);
  await page.getByRole('button', { name: /^month$/i }).click();
  await expect(page.locator('.period-grid.month .calendar-day').nth(27)).toBeVisible();
  await page.getByRole('button', { name: /^day$/i }).click();
  await expect(page.locator('.booking')).toHaveCount(5);
  await page.getByRole('button', { name: '+ New booking', exact: true }).click();
  const editor = page.locator('app-booking-editor');
  await editor.getByLabel('Booking title').fill('E2E reservation');
  await editor.locator('select[formcontrolname=resourceId]').selectOption('r1');
  await editor.locator('select[formcontrolname=startMinute]').selectOption({ label: '09:00' });
  await editor.locator('select[formcontrolname=endMinute]').selectOption({ label: '10:00' });
  await editor.getByRole('button', { name: 'Save booking' }).click();
  await expect(editor.getByRole('alert')).toContainText('already has a booking');
  await editor.locator('select[formcontrolname=startMinute]').selectOption({ label: '16:00' });
  await editor.locator('select[formcontrolname=endMinute]').selectOption({ label: '17:00' });
  await editor.getByRole('button', { name: 'Save booking' }).click();
  await expect(page.getByText('Booking created.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'E2E reservation, 16:00 to 17:00' }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await editor.getByLabel('Booking title').fill('Updated reservation');
  await editor.getByRole('button', { name: 'Save booking' }).click();
  await expect(page.getByText('Booking updated.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Updated reservation, 16:00 to 17:00' }).click();
  await page.getByRole('button', { name: 'Cancel booking', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('Booking cancelled.', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Spaces', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'The Loft' })).toBeVisible();
  await page.getByRole('button', { name: '+ Add space' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Focus room');
  await page.getByLabel('Capacity', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Save space' }).click();
  await expect(page.getByRole('heading', { name: 'Focus room' })).toBeVisible();

  await page.getByRole('link', { name: 'Insights', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Space utilization' })).toBeVisible();
  await expect(page.getByText('Focus room', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await expect(page.getByText('admin@slotly.test', { exact: true })).toBeVisible();
});

test('member cannot open administrator-only team management', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Member', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Space schedule' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Team', exact: true })).toHaveCount(0);
  await page.goto('/team');
  await expect(page.getByRole('heading', { name: 'Space schedule' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: '+ New booking' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Slotly' })).toBeVisible();
});
