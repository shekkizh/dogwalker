import { expect, test, type Locator } from '@playwright/test';

test.use({ hasTouch: true });

async function canTap(control: Locator) {
  await expect
    .poll(() =>
      control.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return node.contains(
          document.elementFromPoint(
            box.x + box.width / 2,
            box.y + box.height / 2,
          ),
        );
      }),
    )
    .toBe(true);
}

async function clearOf(first: Locator, second: Locator) {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(
    a!.x + a!.width <= b!.x ||
      b!.x + b!.width <= a!.x ||
      a!.y + a!.height <= b!.y ||
      b!.y + b!.height <= a!.y,
  ).toBe(true);
}

for (const [width, height] of [
  [568, 320],
  [667, 375],
]) {
  test(`the chapter, field and tools stay reachable at ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() =>
      localStorage.setItem('willowbrook-sound', 'on'),
    );
    await page.goto('/town');
    const button = (name: string | RegExp) =>
      page.getByRole('button', { name, exact: typeof name === 'string' });
    const story = page.getByRole('complementary', {
      name: 'Village green story',
    });
    const field = button(/Wheat field, plot 1, Ready/);
    const maya = page.locator('.wb-hero-frame');
    await canTap(button(/Listen to Bea/));
    await canTap(field);
    await clearOf(story, maya);
    await clearOf(
      page.locator('.wb-site-pin[data-waypoint]'),
      page.locator('.wb-hero-name'),
    );
    await button('Hide story').tap();
    await button(/Show village green story/).tap();
    await button('Harvest 3 wheat').tap();
    await button('Bring wheat to Bea').tap();
    await expect(button('Join Bea for supper')).toBeVisible();
    const speech = page.locator('.maya-customer-speech');
    await clearOf(story, speech);
    await clearOf(speech, maya);
    await clearOf(speech, page.locator('.wb-hero-name'));
    await clearOf(
      page.locator('.maya-customer > img'),
      page.locator('.wb-hero-name'),
    );
    await clearOf(
      page.locator('.wb-green-marker'),
      page.locator('.wb-hero-name'),
    );
    await clearOf(
      button(/^Meet Iona/).getByText('Iona', { exact: true }),
      page.locator('.wb-hero-name'),
    );
    await expect(page.locator('.wb-announcer')).toContainText(
      'Bea sets supper out',
    );
    await expect(page.locator('.wb-toast')).toHaveCSS(
      'clip-path',
      'inset(50%)',
    );
    await canTap(button('Join Bea for supper'));
    await button('Town tools').tap();
    const district = button('District 1 Riverbend');
    await clearOf(district, page.locator('.wb-wallet'));
    await clearOf(story, page.locator('.wb-brand'));
    await clearOf(
      page.locator('.wb-camera'),
      page.getByRole('navigation', { name: 'Town tools' }),
    );
    await district.tap();
    await button('Close panel').tap();
    for (let zoom = 0; zoom < 3; zoom++) {
      if (zoom > 0) await button('Zoom in').tap();
      // Both world axes must scale with the map while the camera zooms.
      const error = await page.locator('.wb-hero').evaluate((actor) => {
        const plane = actor.closest('.wb-map-plane')!.getBoundingClientRect();
        const feet = actor.getBoundingClientRect();
        const { x, y } = (actor as HTMLElement).dataset;
        return Math.hypot(
          feet.x - (plane.x + (Number(x) / 100) * plane.width),
          feet.y - (plane.y + (Number(y) / 100) * plane.height),
        );
      });
      expect(error).toBeLessThan(1);
    }
    await button('Center map').tap();
    await button('Storage').tap();
    await expect(
      page.getByRole('dialog', { name: 'Town storage' }),
    ).toBeVisible();
  });
}

test('the expanded landscape request keeps its supply action visible while reading the details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/town');
  await page.getByRole('button', { name: 'Village board', exact: true }).tap();
  await page.getByRole('button', { name: 'Pin Bread for the ferry' }).tap();
  const ticket = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  const details = ticket.getByRole('region', {
    name: 'Iona’s request details',
  });
  const visit = ticket.getByRole('button', { name: 'Visit bakery' });
  await canTap(visit);
  await clearOf(details, visit);
  await details.focus();
  await page.keyboard.press('End');
  await expect
    .poll(() => details.evaluate((e) => e.scrollTop))
    .toBeGreaterThan(0);
  await canTap(visit);
  await visit.tap();
  await expect(page.getByRole('dialog', { name: 'Bakery' })).toBeVisible();
});
