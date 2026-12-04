import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 320, height: 600 },
]) {
  test(`meet Ravi on the green and carry his bread toward Iona’s ferry request at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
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
