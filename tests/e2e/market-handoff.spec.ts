import { expect, test, type Page } from '@playwright/test';

async function handoffLayout(page: Page) {
  return page.evaluate(() => {
    const rect = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect();
    const hero = rect('.wb-hero-frame');
    const resident = rect('.maya-customer img');
    const wallet = rect('.wb-wallet');
    const ticket = rect('.wb-ticket');
    const caption = document.querySelector<HTMLElement>('.maya-customer span')!;
    const text = document.createRange();
    text.selectNodeContents(caption);
    const overlaps = (a: DOMRect, b: DOMRect) =>
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top;
    const onScreen = (r: DOMRect) =>
      r.left >= -0.5 &&
      r.right <= innerWidth + 0.5 &&
      r.top >= 0 &&
      r.bottom <= innerHeight;
    const heroX = hero.left + hero.width / 2;
    const residentX = resident.left + resident.width / 2;
    const face = document.querySelector('.wb-hero-face')!;
    return {
      heroX,
      recipientSide: Math.sign(residentX - heroX),
      parcelFacing: Math.sign(
        new DOMMatrixReadOnly(getComputedStyle(face).transform).a,
      ),
      recipientOnScreen:
        onScreen(resident) &&
        onScreen(caption.getBoundingClientRect()) &&
        Array.from(text.getClientRects()).every(onScreen) &&
        caption.scrollWidth <= caption.clientWidth + 1,
      walletClear:
        onScreen(wallet) &&
        !overlaps(wallet, ticket) &&
        !overlaps(wallet, caption.getBoundingClientRect()) &&
        !overlaps(wallet, resident),
    };
  });
}

test('a 320px market handoff faces the recipient and keeps their reply and wallet readable through a pan and recenter', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/');
  await page
    .getByRole('button', { name: /Wheat field, plot 1, Ready to collect/ })
    .click();
  const deliver = page.getByRole('button', {
    name: 'Deliver order',
    exact: true,
  });
  await expect(deliver).toBeEnabled();

  // Hold the short parcel pose while issuing real pointer gestures.
  await page.clock.pauseAt(new Date(Date.now() + 500));
  await deliver.click();
  const customer = page.locator('.maya-customer');
  await expect(customer).toContainText('Waiting at the market');
  expect((await handoffLayout(page)).walletClear).toBe(true);
  const working = page.locator(
    '.wb-hero[data-phase="working"][data-activity="deliver"]',
  );
  for (let step = 0; step < 80 && !(await working.count()); step++)
    await page.clock.runFor(50);
  await expect(working).toHaveCount(1);
  await expect(working.locator('img')).toHaveAttribute(
    'src',
    /maya-deliver\.webp$/,
  );
  await expect(customer).toContainText('Taking the parcel');
  const arrival = await handoffLayout(page);
  expect(arrival.recipientOnScreen).toBe(true);
  expect(arrival.walletClear).toBe(true);
  expect(arrival.parcelFacing).toBe(arrival.recipientSide);

  // Move the market to the opposite half without moving Maya's feet.
  const targetX = arrival.recipientSide > 0 ? 215 : 105;
  const delta = targetX - arrival.heroX;
  await page.mouse.move(160, 458);
  await page.mouse.down();
  await page.mouse.move(160 + delta, 458, { steps: 5 });
  await page.mouse.up();
  const panned = await handoffLayout(page);
  expect(panned.recipientSide).toBe(-arrival.recipientSide);
  expect(panned.parcelFacing).toBe(panned.recipientSide);
  expect(panned.recipientOnScreen).toBe(true);
  expect(panned.walletClear).toBe(true);

  await page.clock.runFor(1000);
  await expect(customer).toContainText('The mill can open. Thank you, Maya!');
  await page.getByRole('button', { name: 'Center map' }).click();
  const recentered = await handoffLayout(page);
  expect(recentered.heroX).toBeCloseTo(160, 0);
  expect(recentered.recipientOnScreen).toBe(true);
  expect(recentered.walletClear).toBe(true);
});
