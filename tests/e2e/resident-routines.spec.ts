import { expect, test } from '@playwright/test';
import { createTown, makeOrder } from '../../lib/town/simulation';

test.use({ timezoneId: 'America/Los_Angeles' });

test('Riverbend neighbors work by local hour and meet Maya when they have an order', async ({
  page,
}) => {
  const morning = new Date('2026-12-02T08:00:00-08:00');
  const town = createTown(morning.getTime());
  town.orders[1] = makeOrder(1, 1, 'wheat', 2, {
    resident: 'Otis',
    title: 'Flour for the mill',
  });
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));

  await page.clock.setFixedTime(morning);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const routine = (resident: string) =>
    page.getByRole('figure', { name: new RegExp('^' + resident + ' ') });
  const hazel = routine('Hazel').locator('img[src$="/resident-hazel.webp"]');
  await expect(hazel).toBeVisible();
  await expect(hazel).toHaveJSProperty('naturalWidth', 400);
  await expect(hazel).not.toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hazel).toHaveCSS('animation-name', 'none');

  await page.clock.setFixedTime(new Date('2026-12-02T13:00:00-08:00'));
  await page.reload();
  const meet = page.getByRole('button', {
    name: 'Meet Otis · Flour for the mill',
  });
  const otis = page
    .locator('.village-contact')
    .filter({ has: meet })
    .locator('img[src$="/resident-otis.webp"]');
  await expect(otis).toHaveJSProperty('naturalWidth', 400);
  await expect(routine('Hazel')).toHaveCount(0);
  await expect(routine('Otis')).toHaveCount(0);
  await meet.click();
  const ticket = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await expect(ticket).toContainText('Otis · Miller');
  await ticket.getByRole('button', { name: /^Take \d+ coins$/ }).click();
  await expect(page.getByText(/Delivered to Otis!/)).toBeVisible();
  await page.reload();
  await expect(routine('Otis')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-02T18:00:00-08:00'));
  await page.reload();
  await expect(routine('Otis')).toHaveCount(0);
  const alma = routine('Alma').locator('img[src$="/resident-alma.webp"]');
  await expect(alma).toBeVisible();
  await expect(alma).toHaveJSProperty('naturalWidth', 400);
  await expect(routine('Alma').locator('.resident-tea-guest')).toHaveJSProperty(
    'naturalWidth',
    100,
  );
});
