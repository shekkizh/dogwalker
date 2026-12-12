import { test, expect } from '@playwright/test';

test('a missing satchel emblem keeps the worn keepsake and reloads its artwork', async ({
  page,
}) => {
  const { createTown } = await import('../../lib/town/simulation');
  const town = createTown(Date.now());
  town.journal.completed = 1;
  town.journal.attempts = 1;
  town.journal.ranks.wheat = 1;
  town.journal.wearing = 'wheat';
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(town));
  const emblem = '**/KeepsakeEmblem*';
  await page.route(emblem, (route) => route.abort('failed'));
  const failed = page.waitForEvent('requestfailed', {
    predicate: (request) => request.url().includes('/KeepsakeEmblem'),
  });
  await page.goto('/town');
  await failed;
  const maya = page.locator('[data-actor="maya"]');
  const charm = maya.locator('.wb-hero-charm svg');
  await expect(maya).toHaveAccessibleName(/wearing Golden wheat pin/);
  await expect(charm).toHaveClass(/paw-print/);
  await page.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await expect(
    page.getByRole('button', { name: 'Bring wheat to Bea' }),
  ).toBeEnabled();
  await page.unroute(emblem);
  await page.reload();
  await expect(charm).toHaveClass(/wheat/);
  await expect(maya).toHaveAttribute('data-keepsake', 'wheat');
});

test('Windfall finishes on the same town map when Mochi tracks the scent', async ({
  page,
}) => {
  await page.goto('/town');
  const sheet = page.getByRole('dialog');
  const pinned = page.getByRole('complementary', {
    name: 'Pinned Maya outing',
  });
  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  await sheet
    .getByRole('button', { name: 'Start Mochi and the windfall' })
    .click();
  await sheet
    .getByRole('button', { name: 'Pick apples' })
    .click({ timeout: 18000 });
  await pinned.getByRole('button', { name: 'Follow Mochi’s scent' }).click();
  const clues = page.getByRole('complementary', { name: 'Mochi’s trail' });
  await expect(clues).toContainText('Freshly cut grass');
  await clues.getByRole('button', { name: 'Village green' }).click();
  await pinned.getByRole('button', { name: 'Collect keepsake' }).click();
  await sheet.getByRole('button', { name: 'Save journal page' }).click();
  await expect(
    sheet.getByRole('button', { name: 'Put away Pressed leaf' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/town$/);
});

test('Maya chooses an outing, bakes for her neighbors, saves the journal page and wears its keepsake after returning', async ({
  page,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(18000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/town');
  const open = page.getByRole('button', { name: 'Open Maya’s field journal' });
  const sheet = page.getByRole('dialog');
  const pinned = page.getByRole('complementary', {
    name: 'Pinned Maya outing',
  });
  await open.click();
  await expect(
    sheet.getByRole('button', { name: 'Start Mochi and the windfall' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Start The crooked loaf' }).click();
  await expect(
    sheet.getByRole('listitem').filter({ hasText: 'Gather wheat for Bea' }),
  ).toHaveAttribute('aria-current', 'step');
  await sheet.getByRole('button', { name: 'Harvest wheat' }).click();
  await expect(pinned.getByText('Step 2 of 3')).toBeVisible({ timeout: 20000 });
  await pinned.getByRole('button', { name: 'Bake the crooked loaf' }).click();
  await sheet.getByRole('button', { name: 'Make bread' }).click();
  await expect(sheet).toHaveCount(0);
  // A real running bakery and the private outing both persist between sessions.
  await expect(
    pinned.getByRole('button', { name: 'Bake the crooked loaf' }),
  ).toBeEnabled({ timeout: 20000 });
  await page.reload();
  await expect(pinned.getByText('Step 2 of 3')).toBeVisible();
  const bakery = page.getByRole('button', {
    name: /Bakery, plot 3, Ready to collect/,
  });
  await expect(bakery).toBeVisible({ timeout: 30000 });
  await expect(bakery).toHaveAccessibleDescription(/For Bea/);
  await pinned.getByRole('button', { name: 'Bake the crooked loaf' }).click();
  await expect(pinned.getByText('Step 3 of 3')).toBeVisible({ timeout: 20000 });
  await pinned.getByRole('button', { name: 'Bring a loaf to Bea' }).click();
  await expect(page.locator('.maya-customer')).toContainText('Bea');
  await expect(page.getByText(/Delivered a loaf to Bea!/).first()).toBeVisible({
    timeout: 20000,
  });
  await expect(page.locator('.maya-customer')).toContainText(
    'Keep the crooked heel',
  );
  await pinned.getByRole('button', { name: 'Collect keepsake' }).click();
  await expect(sheet.getByRole('blockquote')).toContainText('crooked heel');
  await sheet.getByRole('button', { name: 'Save journal page' }).click();
  const pin = sheet.getByRole('button', { name: 'Put away Golden wheat pin' });
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await pin.click();
  await sheet.getByRole('button', { name: 'Wear Golden wheat pin' }).click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-actor="maya"]')).toHaveAttribute(
    'data-keepsake',
    'wheat',
  );
  await page.reload();
  await open.click();
  await expect(sheet.getByText(/1 page saved.*golden wheat pin/)).toBeVisible();
  await expect(
    sheet.getByRole('button', { name: 'Put away Golden wheat pin' }),
  ).toBeVisible();
});

test('Maya’s cross-district journal directions open the destination order board and village green', async ({
  page,
}) => {
  const sim = await import('../../lib/town/simulation');
  let time = Date.now() - 86400000,
    town = sim.createTown(time);
  const run = (action: Parameters<typeof sim.applyAction>[1]) => {
    const r = sim.applyAction(town, action, (time += 60000));
    expect(r.ok, r.message).toBe(true);
    town = r.town;
  };
  run({ type: 'startOuting', id: sim.getMayaJournal(town).offers[0].id });
  run({ type: 'collect', plot: 0 });
  run({ type: 'produce', plot: 2 });
  run({ type: 'collect', plot: 2 });
  run({
    type: 'deliverOuting',
    district: 0,
    id: sim.getMayaJournal(town).active!.outing.id,
  });
  run({ type: 'deliver', slot: 0 });
  run({ type: 'claimOuting', id: sim.getMayaJournal(town).active!.outing.id });
  run({ type: 'expand' });
  run({ type: 'visit', district: 0 });
  const lantern = sim
    .getMayaJournal(town)
    .offers.find((o) => o.keepsake === 'lantern')!;
  expect(lantern.steps.map((s) => s.district)).toEqual([1, 0]);
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(town));
  await page.goto('/town');
  const sheet = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  await sheet.getByRole('button', { name: 'Start The last lantern' }).click();
  await sheet.getByRole('button', { name: 'Open local orders' }).click();
  await expect(
    page.getByRole('region', { name: 'Clover Meadow interactive map' }),
  ).toBeVisible();
  await expect(
    sheet.getByRole('heading', { name: 'Village board' }),
  ).toBeVisible();
  const ravi = sheet
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) });
  await ravi.getByRole('button', { name: 'Take 44 coins' }).click();
  await expect(sheet.getByText(/Delivered to Ravi!/)).toBeVisible({
    timeout: 20000,
  });
  await sheet.getByRole('button', { name: 'Close panel' }).click();
  await page
    .getByRole('complementary', { name: 'Pinned Maya outing' })
    .getByRole('button', { name: 'Host a neighborhood gathering' })
    .click();
  await expect(
    page.getByRole('region', { name: 'Riverbend interactive map' }),
  ).toBeVisible();
  await expect(
    sheet.getByRole('heading', { name: /gathering/i }).first(),
  ).toBeVisible();
});

for (const supperDelivered of [false, true]) {
  test(`tapping Bea gives her the journal loaf ${supperDelivered ? 'after' : 'before'} the supper delivery`, async ({
    page,
  }) => {
    const { applyAction, createTown, getMayaJournal } =
      await import('../../lib/town/simulation');
    let now = Date.now() - 86400000;
    let town = createTown(now);
    const take = (action: Parameters<typeof applyAction>[1]) => {
      const result = applyAction(town, action, (now += 60000));
      expect(result.ok, result.message).toBe(true);
      town = result.town;
    };
    take({ type: 'startOuting', id: getMayaJournal(town).offers[0].id });
    take({ type: 'collect', plot: 0 });
    take({ type: 'produce', plot: 2 });
    take({ type: 'collect', plot: 2 });
    if (supperDelivered) {
      take({ type: 'collect', plot: 0 });
      take({ type: 'deliver', slot: 0 });
    }
    const before = town;
    await page.addInitScript((save) => {
      if (!localStorage.getItem('willowbrook-town-v1'))
        localStorage.setItem('willowbrook-town-v1', save);
    }, JSON.stringify(town));
    await page.goto('/town');
    const map = page.getByRole('region', { name: 'Riverbend interactive map' });
    const bea = map.getByRole('button', {
      name: 'Meet Bea · Bring a loaf to Bea',
    });
    await expect(bea).toHaveCount(1);
    await bea.click();
    await expect(page.locator('.maya-customer')).toContainText(
      'Keep the crooked heel',
    );
    const after = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('willowbrook-town-v1')!),
    );
    expect(after.inventory.bread).toBe(before.inventory.bread - 1);
    expect(after.orders).toEqual(before.orders);
    await expect(
      page.getByRole('button', { name: 'Collect keepsake' }),
    ).toBeVisible();
  });
}
