import { expect, test } from '@playwright/test';
import { openTownTools, pinResidentOrder } from './town-tools';

test('direct harvesting and a chosen gathering change the next crop payout', async ({
  page,
}) => {
  await page.goto('/town');
  const tools = await openTownTools(page);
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
  await page.getByRole('button', { name: 'Hide story', exact: true }).click();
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
  await openTownTools(page);
  await events.click();
  await expect(
    dialog.getByRole('heading', { name: 'Growers’ picnic' }),
  ).toBeVisible();
  await expect(dialog.getByText('3 local collections left')).toBeVisible();
});

test('a phone player can finish a pinned resident order from the map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/town');
  const ticket = await pinResidentOrder(page, 'The morning market');
  await ticket.getByRole('button', { name: 'Resident order' }).click();
  await expect(ticket.getByText(/needs 1 more wheat/)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await ticket.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await ticket.getByRole('button', { name: 'Deliver order' }).click();
  await expect(page.getByText(/Delivered to Bea!/)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const dock = await openTownTools(page);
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
  await page.goto('/town');
  const dialog = page.getByRole('dialog');
  const dock = await openTownTools(page);
  async function openCharter() {
    await dock
      .getByRole('button', { name: 'Village board', exact: true })
      .click();
    await dialog
      .getByRole('button', { name: /Regional trade charters/ })
      .click();
  }

  await dock
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  await dialog
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) })
    .getByRole('button', { name: 'Take 44 coins' })
    .click();
  await dialog.getByText(/Delivered to Ravi!/).waitFor();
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
  await expect(
    dialog.getByText('2 from this batch will load your trade charter.'),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  const ticket = await pinResidentOrder(page, 'The morning market');
  await expect(ticket.getByText('2 of 3 for charter cargo')).toBeVisible();
  await ticket.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Dispatch charter' }).click();
  await expect(
    page.getByRole('button', { name: 'Dispatch charter' }),
  ).toHaveCount(0);
  await page.reload();
  await openTownTools(page);
  await dock.getByRole('button', { name: 'Explore' }).click();
  await expect(
    dialog.getByRole('button', { name: /Clover Meadow.*Apples training \+1/ }),
  ).toBeVisible();
});

for (const alternate of [false, true]) {
  const title = alternate
    ? 'a resident order finds an unreserved bakery in a different district'
    : 'a fully reserved bakery harvest never promises bread for a pinned resident';
  test(title, async ({ page }) => {
    const sim = await import('../../lib/town/simulation');
    let start = Date.now() - 86400000;
    let town = sim.createTown(start);
    function perform(action: Parameters<typeof sim.applyAction>[1]) {
      start += 60000;
      const result = sim.applyAction(town, action, start);
      expect(result.ok, result.message).toBeTruthy();
      town = result.town;
    }
    perform({ type: 'deliver', slot: 1 });
    perform({ type: 'expand' });
    const reverse = town.trade!.offers[1];
    perform({ type: 'acceptCharter', id: reverse.id });
    perform({ type: 'visit', district: 0 });
    perform({ type: 'produce', plot: 2 });
    if (alternate) {
      while (town.coins < sim.BUILDINGS.bakery.cost) {
        perform({ type: 'collect', district: 0, plot: 0 });
        perform({ type: 'sell', good: 'wheat', quantity: 3 });
      }
      perform({ type: 'collect', district: 0, plot: 0 });
      perform({ type: 'build', district: 1, plot: 1, kind: 'bakery' });
      perform({ type: 'produce', district: 1, plot: 1 });
    }
    await page.addInitScript(
      (save) => localStorage.setItem('willowbrook-town-v1', save),
      JSON.stringify(town),
    );
    await page.goto('/town');
    const dialog = page.getByRole('dialog');
    const pinned = await pinResidentOrder(page, 'Bread for the ferry');
    if (alternate) {
      await pinned
        .getByRole('button', { name: 'Visit Clover Meadow for bread' })
        .click();
      await dialog.getByRole('button', { name: 'Collect 2 bread' }).click();
      await pinned.getByRole('button', { name: 'Take 60 coins' }).click();
      await expect(page.getByText(/Delivered to Iona!/)).toBeVisible();
      return;
    }
    await expect(
      pinned.getByText(/Charter reserves all 2 bread/),
    ).toBeVisible();
    await expect(
      pinned.getByRole('button', { name: 'Collect 2 bread' }),
    ).toHaveCount(0);
    await expect(
      pinned.getByRole('button', { name: 'Load 2 bread for charter' }),
    ).toBeVisible();
    await pinned.getByRole('button', { name: 'Review charter' }).click();
    await expect(
      dialog.getByRole('heading', { name: 'Regional trade charters' }),
    ).toBeVisible();
  });
}

test('a hungry workshop at a Makers’ fair sends the player to the missing ingredient', async ({
  page,
}) => {
  const sim = await import('../../lib/town/simulation');
  const start = Date.now() - 60000;
  let town = sim.createTown(start);
  for (const action of [
    { type: 'sell', good: 'wheat', quantity: 2 },
    { type: 'build', kind: 'field', plot: 3 },
    { type: 'hostGathering', district: 0, round: 1, kind: 'makers' },
  ] as const) {
    const result = sim.applyAction(town, action, start);
    expect(result.ok, result.message).toBeTruthy();
    town = result.town;
  }
  await page.addInitScript(
    (save) => localStorage.setItem('willowbrook-town-v1', save),
    JSON.stringify(town),
  );
  await page.goto('/town');
  const tools = await openTownTools(page);
  await tools.getByRole('button', { name: /Gatherings/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Bakery needs 2 more wheat.')).toBeVisible();
  await expect(dialog.getByText('Ready to start production')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Find wheat' }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Wheat field' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Collect 3 wheat' }),
  ).toBeEnabled();
});

test('a mastered charter offers a payout or an investment that opens a freight depot on the map', async ({
  page,
}) => {
  const sim = await import('../../lib/town/simulation');
  let clock = Date.now() - 86400000;
  let town = sim.createTown(clock);
  const run = (action: Parameters<typeof sim.applyAction>[1]) => {
    clock += 60000;
    const result = sim.applyAction(town, action, clock);
    expect(result.ok, result.message).toBeTruthy();
    town = result.town;
  };
  run({ type: 'deliver', slot: 1 });
  run({ type: 'expand' });
  // Replay earlier shipments using ordinary simulation actions. Leave the
  // qualifying delivery loaded for the player to settle through the UI.
  for (let round = 0; round < 8; round++) {
    const offer = town.trade!.offers.find(
      (option) => option.stops[1].district === 1,
    )!;
    run({ type: 'acceptCharter', id: offer.id });
    for (const [index, stop] of offer.stops.entries()) {
      const site = town.districts[stop.district].plots.findIndex(
        (plot) => plot && sim.BUILDINGS[plot.kind].good === stop.good,
      );
      while (town.trade!.loaded[index] < stop.quantity) {
        if (town.districts[stop.district].plots[site]!.readyAt === null) {
          while (town.inventory.wheat < 2)
            run({ type: 'collect', district: 0, plot: 0 });
          run({ type: 'produce', district: stop.district, plot: site });
        }
        run({ type: 'collect', district: stop.district, plot: site });
      }
    }
    if (sim.platformInvestments(town, offer).length) break;
    run({ type: 'dispatchCharter', id: offer.id });
  }
  const selected = town.trade!.offers.find(
    (offer) => offer.id === town.trade!.selected,
  )!;
  const express = sim
    .platformInvestments(town, selected)
    .find((option) => option.mode === 'express')!;
  expect(express.tier).toBe(1);
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.goto('/town');
  await page.getByRole('button', { name: 'Settle charter' }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('button', { name: /Dispatch for full payout/ }),
  ).toBeEnabled();
  await expect(
    dialog.getByRole('button', { name: /Choose cooperative/ }),
  ).toBeEnabled();
  await dialog
    .getByRole('button', {
      name: `Choose express · Keep ${express.coins} coins`,
    })
    .click();
  await expect(dialog.getByText(/Charter delivered!/)).toBeVisible();
  await page.keyboard.press('Escape');
  const depot = page.getByRole('button', {
    name: /Freight platform in Clover Meadow, express tier 1/,
  });
  await expect(depot).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Hide story', exact: true }).click();
  await depot.click();
  await expect(
    dialog.getByRole('heading', { name: 'Regional trade charters' }),
  ).toBeVisible();
});

test('a returning player gets a seven-day atlas recap with a route to a real harvest', async ({
  page,
  context,
}) => {
  const firstVisit = new Date('2026-11-01T12:00:00Z');
  await page.clock.install({ time: firstVisit });
  await page.goto('/town');
  const tools = await openTownTools(page);
  await tools.getByRole('button', { name: 'Explore' }).click();
  await expect(page.getByRole('heading', { name: /Back after/ })).toHaveCount(
    0,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Bakery, plot 3/ }).click();
  await page.getByRole('button', { name: 'Make bread' }).click();
  await expect(
    page.getByRole('button', { name: /Bakery, plot 3, In production/ }),
  ).toBeVisible();
  await page.close();

  const returning = await context.newPage();
  await returning.clock.install({ time: new Date('2026-11-08T13:00:00Z') });
  await returning.goto('/town');
  const returningTools = await openTownTools(returning);
  await returningTools.getByRole('button', { name: 'Explore' }).click();
  const recap = returning.getByRole('region', { name: 'Back after 7 days' });
  await expect(
    recap.getByText('3 batches are ready across 1 district.'),
  ).toBeVisible();
  await recap
    .getByRole('button', { name: 'Visit the wheat field in Riverbend' })
    .click();
  await returning.getByRole('button', { name: 'Collect 3 wheat' }).click();
  await expect(
    returning.getByRole('button', {
      name: /Wheat field, plot 1, In production/,
    }),
  ).toBeVisible();
  await returning.reload();
  await openTownTools(returning);
  await returningTools.getByRole('button', { name: 'Explore' }).click();
  await expect(
    returning.getByRole('heading', { name: /Back after/ }),
  ).toHaveCount(0);
});

async function firstChapter(clock: number, ready: boolean) {
  const sim = await import('../../lib/town/simulation');
  let town = sim.createTown(clock);
  function run(action: Parameters<typeof sim.applyAction>[1]) {
    clock += 60000;
    const result = sim.applyAction(town, action, clock);
    expect(result.ok, result.message).toBe(true);
    town = result.town;
  }
  for (const action of [
    { type: 'deliver', slot: 1 },
    { type: 'expand' },
    { type: 'collect', district: 0, plot: 0 },
    { type: 'deliver', district: 1, slot: 0 },
    { type: 'produce', district: 0, plot: 2 },
    { type: 'collect', district: 0, plot: 2 },
  ] as const)
    run(action);
  if (ready) {
    run({ type: 'collect', district: 0, plot: 0 });
    run({ type: 'deliver', district: 1, slot: 2 });
  }
  return { sim, clock, town };
}

test('two local chapter goals open a guild, advance the atlas and supply a workshop', async ({
  page,
}) => {
  const { sim, town } = await firstChapter(Date.now() - 86400000, false);
  expect(sim.getRegion(town)?.goals.map((goal) => goal.progress)).toEqual([
    1, 1,
  ]);
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/town');
  const tools = await openTownTools(page);
  const dialog = page.getByRole('dialog');
  async function openAtlas() {
    await tools.getByRole('button', { name: 'Explore' }).click();
    await dialog.getByRole('button', { name: /Regional atlas/ }).click();
  }
  await openAtlas();
  await dialog.getByRole('button', { name: 'Visit a producer' }).click();
  await dialog.getByRole('button', { name: 'Collect 3 wheat' }).click();
  await expect(dialog).toHaveCount(0);
  await openAtlas();
  await dialog.getByRole('button', { name: 'Open local orders' }).click();
  await dialog
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Bread for the ferry' }) })
    .getByRole('button', { name: 'Take 60 coins' })
    .click();
  await expect(dialog.getByText(/Delivered to Iona!/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Sail another day' }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Village board' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await openAtlas();
  await expect(
    dialog.getByRole('button', { name: 'Commission irrigation canals' }),
  ).toBeEnabled();
  await dialog
    .getByRole('button', { name: 'Commission makers’ guild' })
    .click();
  await expect(dialog.getByText('Chapter 2', { exact: true })).toBeVisible();
  await expect(
    dialog.getByText(/Chapter 1 commissioned makers’ guild/),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await openTownTools(page);
  await openAtlas();
  await dialog
    .getByRole('button', { name: 'View public work in Clover Meadow' })
    .click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Makers’ guild in Clover Meadow' })
    .click();
  await expect(
    dialog.getByRole('heading', { name: 'Regional atlas' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await tools.getByRole('button', { name: 'Explore' }).click();
  await dialog.getByRole('button', { name: /Riverbend.*plots in use/ }).click();
  await tools.getByRole('button', { name: 'Storage' }).click();
  await dialog.getByRole('button', { name: /Bread Bakery/ }).click();
  await expect(
    dialog.getByText(
      'One guild supply replaces an ingredient in the next batch.',
    ),
  ).toBeVisible();
  await expect(dialog.getByText('3 / 1')).toBeVisible();
  await dialog.getByRole('button', { name: 'Make bread' }).click();
  await expect(dialog).toHaveCount(0);
});

test('a full farming district can choose a market ferry and use its parcel for a full-price order', async ({
  page,
}) => {
  const seed = await firstChapter(Date.now() - 86400000, true);
  const { sim } = seed;
  let { town, clock } = seed;
  function run(action: Parameters<typeof sim.applyAction>[1]) {
    const result = sim.applyAction(town, action, (clock += 60000));
    expect(result.ok, result.message).toBe(true);
    town = result.town;
  }
  for (const [plot, site] of town.districts[1].plots.entries()) {
    if (site) continue;
    while (town.coins < sim.BUILDINGS.field.cost) {
      run({ type: 'collect', district: 0, plot: 0 });
      run({ type: 'sell', good: 'wheat', quantity: 3 });
    }
    run({ type: 'build', plot, kind: 'field' });
  }
  run({ type: 'sell', good: 'wheat', quantity: 1 });
  const wheatOrder = town.orders.find((order) => order.needs.wheat === 3)!;
  expect(wheatOrder).toBeDefined();
  const payout = wheatOrder.coins;
  expect(town.inventory.wheat).toBe(2);
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/town');
  const dock = await openTownTools(page);
  const dialog = page.getByRole('dialog');
  await dock.getByRole('button', { name: 'Explore' }).click();
  await dialog.getByRole('button', { name: /Regional atlas/ }).click();
  await expect(
    dialog.getByText(
      'Clover Meadow has six occupied plots and no workshop to use supplies.',
    ),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Commission market ferry' }).click();
  await dialog
    .getByRole('button', { name: 'View public work in Clover Meadow' })
    .click();
  await page
    .getByRole('button', { name: 'Market ferry in Clover Meadow' })
    .click();
  await expect(dialog.getByText(/Market parcels 1\/1/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close panel' }).click();
  const pinned = await pinResidentOrder(page, wheatOrder.title);
  await expect(
    pinned.getByText('A market parcel covers 1 wheat.'),
  ).toBeVisible();
  await pinned.getByRole('button', { name: `Take ${payout} coins` }).click();
  await expect(
    page.getByText(
      new RegExp(`Delivered to ${wheatOrder.resident}!.*\\+${payout} coins`),
    ),
  ).toBeVisible();
  await expect(pinned.getByText(/A market parcel covers/)).toHaveCount(0);
});

test('a watered orchard keeps its extra apple for a player returning a week later', async ({
  page,
  context,
}) => {
  const firstDay = new Date('2026-11-01T12:00:00Z');
  const { town } = await firstChapter(firstDay.getTime() - 86400000, true);
  await page.clock.install({ time: firstDay });
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.goto('/town');
  const tools = await openTownTools(page);
  const dialog = page.getByRole('dialog');
  await tools.getByRole('button', { name: 'Explore' }).click();
  await dialog.getByRole('button', { name: /Regional atlas/ }).click();
  await expect(
    dialog.getByText(
      'Permanent water storage grows from 0 to 1 in both districts.',
    ),
  ).toBeVisible();
  await dialog
    .getByRole('button', { name: 'Commission irrigation canals' })
    .click();
  await expect(dialog.getByText('Chapter 2', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close panel' }).click();
  await tools.getByRole('button', { name: 'Storage' }).click();
  await dialog.getByRole('button', { name: /Apples Apple orchard/ }).click();
  await dialog.getByRole('button', { name: 'Collect 2 apples' }).click();
  await page
    .getByRole('button', { name: /Apple orchard, plot \d+, In production/ })
    .click();
  await expect(
    dialog.getByText(/Leave this irrigated batch.*1 extra apple/),
  ).toBeVisible();
  await page.close();

  const returning = await context.newPage();
  await returning.clock.install({ time: new Date('2026-11-08T13:00:00Z') });
  await returning.goto('/town');
  const nav = await openTownTools(returning);
  await nav.getByRole('button', { name: 'Explore' }).click();
  const report = returning.getByRole('region', { name: 'Back after 7 days' });
  await expect(
    report.getByText('One irrigated batch holds an extra good.'),
  ).toBeVisible();
  await report
    .getByRole('button', { name: 'Visit the apple orchard in Clover Meadow' })
    .click();
  const details = returning.getByRole('dialog');
  await expect(
    details.getByText('Canal water added 1 extra apple to this harvest.'),
  ).toBeVisible();
  await details.getByRole('button', { name: 'Collect 3 apples' }).click();
  await nav.getByRole('button', { name: 'Storage' }).click();
  await expect(
    details.getByRole('button', { name: '5 Apples Apple orchard' }),
  ).toBeVisible();
});
