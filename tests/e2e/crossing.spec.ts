import { expect, test, type Page } from '@playwright/test';

test.use({ reducedMotion: 'reduce', hasTouch: true });

async function start(page: Page) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'The lost bell' }),
  ).toBeVisible();
  await page.waitForLoadState('networkidle');
}
async function route(page: Page, stops: string[]) {
  for (const name of stops) {
    const fetch = name.startsWith('*');
    if (fetch)
      await page.getByRole('button', { name: /Fetch with Mochi/ }).tap();
    const target = page.getByRole('button', {
      name: new RegExp(
        '^' +
          name.replace('*', '') +
          ',.*' +
          (fetch ? 'fetch' : '1 move') +
          '$',
      ),
    });
    await target.tap();
    await expect(page.locator('.pin.here')).toBeEnabled();
  }
}
async function solve(page: Page, answers: string[], choice: string) {
  const panel = page.getByRole('dialog');
  for (const name of answers)
    await panel.getByRole('button', { name, exact: true }).tap();
  await expect(panel.getByLabel('3 of 3 stars')).toBeVisible();
  await panel.getByRole('button', { name: new RegExp(choice) }).tap();
}
test('phone player makes every record crossing, reloads and replays the final choice', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await route(page, [
    'Stone Bridge',
    'Old Willow',
    'Bea',
    'Orchard',
    'June',
    'Ferry Dock',
  ]);
  await page.getByText('Berth 2 · Dawn').tap();
  await expect(page.getByText('Try another locker.')).toBeVisible();
  await solve(page, ['Berth 2 · Dusk'], 'Train Mochi');
  await route(page, ['*Hay Barn', 'Red Maple', 'Otis', '*Vineyard']);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shell horn' })).toBeVisible();
  await route(page, ['Red Maple', 'Station', 'Finn', 'Station']);
  await solve(page, ['Bird', 'Shell', 'Bell'], 'Practice with Finn');
  await route(page, [
    'Marisol',
    '*Old Well',
    'Fish Market',
    'Jetty',
    'Bram',
    'Tide Safe',
    '*Boatyard',
  ]);
  await solve(page, ['3', '6', '4'], 'Send for Nell');

  for (const [i, ending] of [
    'The night captain',
    'A table on the tide',
  ].entries()) {
    await route(page, [
      'Hazel',
      '*Old Willow',
      'Orchard',
      'Crossroads',
      'Windmill',
      'Iona',
      '*Garden',
      'Windmill',
      'Bridge',
    ]);
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('button', { name: 'Balance both sides' }),
    ).toBeDisabled();
    await dialog.getByRole('button', { name: /Cheese/ }).tap();
    await dialog.getByRole('button', { name: /Flowers/ }).tap();
    await solve(
      page,
      ['Set sail'],
      i ? 'Ring from the bank' : 'Ring from the boat',
    );
    await expect(dialog.getByRole('heading', { name: ending })).toBeVisible();
    await expect(dialog.getByText(/Master navigator/)).toBeVisible();
    await expect
      .poll(() =>
        dialog
          .locator('.final-art img')
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    if (!i) {
      await dialog.getByRole('button', { name: /Riverbend · 4/ }).tap();
      await dialog.getByRole('button', { name: 'Replay chapter' }).tap();
    }
  }
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'A table on the tide' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('preview, undo, keyboard and a trip to the village preserve the investigation', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('button', { name: /Old Willow/ }).click();
  await expect(
    page.getByRole('button', { name: /Walk · 2 moves/ }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('f');
  await page.getByRole('button', { name: /Orchard, clue, fetch/ }).click();
  await expect(
    page.getByRole('heading', { name: 'A pressed blossom' }),
  ).toBeVisible();
  await page.keyboard.press('z');
  await expect(
    page.getByRole('heading', { name: 'The lost bell' }),
  ).toBeVisible();
  await page.keyboard.press('j');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await route(page, ['Stone Bridge']);
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('link', { name: /Village life/ }).click();
  await expect(page).toHaveURL(/\/town$/);
  await page.getByRole('button', { name: 'Town settings' }).click();
  await page.getByRole('link', { name: /Play The Last Ferry/ }).click();
  await expect(
    page.getByRole('heading', { name: 'A faded ticket' }),
  ).toBeVisible();
});
