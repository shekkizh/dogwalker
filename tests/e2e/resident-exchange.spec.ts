import { expect, test } from '@playwright/test';
import { createTown, makeOrder } from '../../lib/town/town-state';

test.describe('the shared station stop on a landscape phone', () => {
  test.use({
    viewport: { width: 568, height: 320 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });

  test('each neighbor receives a tap in front of the nearby field and bakery', async ({
    page,
  }) => {
    const town = createTown(Date.now());
    town.orders = [
      makeOrder(0, 6, 'wheat', 2, {
        resident: 'Nell',
        title: 'The signal cabin mouse',
      }),
      makeOrder(1, 6, 'cheese', 1, {
        resident: 'Theo',
        title: 'Cheese for the ferry',
      }),
      town.orders[2],
    ];
    await page.addInitScript((raw) => {
      if (!localStorage.getItem('willowbrook-town-v1'))
        localStorage.setItem('willowbrook-town-v1', raw);
    }, JSON.stringify(town));
    for (const { resident } of town.orders) {
      await page.goto('/town');
      const contact = page.getByRole('button', {
        name: new RegExp('^Meet ' + resident + ' ·'),
      });
      await expect(contact).toBeVisible();
      const controls = await page
        .locator('button, summary, a[href], [tabindex="0"]')
        .count();
      for (let step = 0; step < controls; step++) {
        await page.keyboard.press('Tab');
        if (await contact.evaluate((node) => node === document.activeElement))
          break;
      }
      await expect(contact).toBeFocused();
      const box = await contact.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await contact.tap();
      await expect(
        page.getByRole('complementary', { name: 'Pinned resident order' }),
      ).toContainText(resident);
    }
  });
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 320, height: 600 },
]) {
  test(`meet Ravi on the green and carry his bread toward Iona’s ferry request at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/town');
    const ravi = page.getByRole('button', {
      name: 'Meet Ravi · Orchard picnic',
    });
    const iona = page.getByRole('button', {
      name: 'Meet Iona · Bread for the ferry',
    });
    await expect(ravi).toBeInViewport({ ratio: 0.8 });
    await expect(iona).toBeVisible();
    await ravi.click();
    const ticket = page.getByRole('complementary', {
      name: 'Pinned resident order',
    });
    await expect(ticket).toContainText('Ravi · Beekeeper');
    await expect(ticket).toContainText('My new apprentice');
    await expect(
      ticket.getByRole('button', { name: 'Take 44 coins' }),
    ).toBeEnabled();
    await expect(ravi).toHaveAccessibleDescription('Choose your payment');
    await expect(ravi.locator('span[data-waypoint] img')).toHaveAttribute(
      'src',
      '/town/ui/apples.webp',
    );
    await ticket
      .getByRole('button', { name: 'Trade for 1 bread + 26 coins' })
      .click();
    await expect(
      page.getByText(/Delivered to Ravi!.*26 coins.*1 bread/),
    ).toBeVisible();
    await expect(page.locator('.maya-customer')).toContainText('honey crust');
    await expect(ravi).toHaveCount(0);

    await page.reload();
    // On a phone, folding the story card opens up the upper river path.
    if (viewport.width === 320)
      await page
        .getByRole('button', { name: 'Hide story', exact: true })
        .click();
    await iona.click();
    await expect(ticket).toContainText('Iona · River cartographer');
    await expect(ticket).toContainText('tracing the old ferry line');
    await expect(
      ticket.getByRole('button', { name: 'Visit bakery' }),
    ).toBeEnabled();
    const save = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('willowbrook-town-v1')!),
    );
    expect(save.inventory).toMatchObject({ bread: 1, apples: 0 });
    expect(save.coins).toBe(266);
    expect(save.recentResidents).toEqual(['Ravi']);
    expect(save.orders[1].resident).not.toBe('Ravi');
    const marker = page
      .getByRole('button', { name: /^Bakery, plot 3/ })
      .locator('.wb-site-pin');
    await expect(marker).toHaveText('For Iona');
    await expect(marker).toBeInViewport({ ratio: 1 });
    await marker.click();
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Make bread' }),
    ).toBeEnabled();
  });
}
