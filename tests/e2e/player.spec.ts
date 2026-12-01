import { expect, test } from '@playwright/test';

test('direct harvesting and a chosen gathering change the next crop payout', async ({
  page,
}) => {
  await page.goto('/');
  const tools = page.getByRole('navigation', { name: 'Town tools' });
  const dialog = page.getByRole('dialog');
  const events = tools.getByRole('button', { name: /Gatherings/ });
  await expect(events).toHaveAccessibleName(/3 of 5/);
  await page
    .getByRole('button', { name: /Wheat field, plot 1, Ready to collect/ })
    .click();
  await expect(events).toHaveAccessibleName(/4 of 5/);
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: /Bakery, plot 3/ }).click();
  await dialog.getByRole('button', { name: 'Make bread' }).click();
  await expect(
    page.getByText(/Your district gathering is ready/),
  ).toBeVisible();
  await expect(events).toHaveAccessibleName(/Ready to host/);
  await events.click();
  await dialog
    .getByRole('button', { name: 'Host gathering · Growers’ picnic' })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(events).toHaveAccessibleName(/4 collections left/);

  const orchard = page.getByRole('button', {
    name: /Apple orchard, plot 2, Ready to collect/,
  });
  await expect(orchard).toBeVisible({ timeout: 13000 });
  await orchard.click();
  await expect(events).toHaveAccessibleName(/3 collections left/);
  await tools.getByRole('button', { name: 'Storage' }).click();
  await dialog.getByRole('button', { name: /6 Apples Apple orchard/ }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Apple orchard' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: /Upgrade for/ }),
  ).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.reload();
  await events.click();
  await expect(
    dialog.getByRole('heading', { name: 'Growers’ picnic' }),
  ).toBeVisible();
  await expect(dialog.getByText('3 local collections left')).toBeVisible();
});

test('a new phone player can finish the pinned order without opening a panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/');
  const ticket = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await expect(ticket.getByText(/needs 1 more wheat/)).toBeVisible();
  await ticket.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await ticket.getByRole('button', { name: 'Deliver order' }).click();
  await expect(page.getByText(/Delivered to Maya!/)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const dock = page.getByRole('navigation', { name: 'Town tools' });
  const event = dock.getByRole('button', { name: /Gatherings/ });
  const bounds = await event.boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await event.click();
  await expect(
    page.getByRole('heading', { name: 'District gatherings' }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Gathering preparation' }),
  ).toHaveAttribute('value', '4');
});

test('a regional charter reserves local harvests and trains the chosen destination', async ({
  page,
}) => {
  await page.goto('/');
  const dialog = page.getByRole('dialog');
  const dock = page.getByRole('navigation', { name: 'Town tools' });
  async function openCharter() {
    await dock.getByRole('button', { name: /Orders/ }).click();
    await dialog
      .getByRole('button', { name: /Regional trade charters/ })
      .click();
  }

  await dock.getByRole('button', { name: /Orders/ }).click();
  await dialog
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) })
    .getByRole('button', { name: 'Deliver order' })
    .click();
  await dialog.getByText(/Delivered to June!/).waitFor();
  await page.keyboard.press('Escape');
  await dock.getByRole('button', { name: 'Explore' }).click();
  await dialog.getByRole('button', { name: /Claim district/ }).click();
  await expect(
    page.getByRole('region', { name: 'Clover Meadow interactive map' }),
  ).toBeVisible();

  await openCharter();
  await dialog
    .getByRole('button', {
      name: 'Accept route to Clover Meadow for apples training',
    })
    .click();
  await expect(
    dialog.getByRole('button', { name: 'Dispatch charter' }),
  ).toBeDisabled();
  await dialog
    .getByRole('button', { name: 'Load 2 apples from Clover Meadow' })
    .click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Cargo 2/4' }).click();
  await expect(dialog.getByText('2 / 2 apples loaded')).toBeVisible();
  await dialog
    .getByRole('button', { name: 'Visit Riverbend for wheat' })
    .click();
  await dialog.getByRole('button', { name: 'Collect 3 wheat' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Dispatch charter' }).click();
  await expect(
    page.getByRole('button', { name: 'Dispatch charter' }),
  ).toHaveCount(0);
  await page.reload();
  await dock.getByRole('button', { name: 'Explore' }).click();
  await expect(
    dialog.getByRole('button', { name: /Clover Meadow.*Apples training \+1/ }),
  ).toBeVisible();
});
