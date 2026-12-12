import { expect, test, type Page } from '@playwright/test';

const reviewUrl = process.env.WILLOWBROOK_CRITIC_URL;
if (reviewUrl) test.use({ baseURL: reviewUrl });

function ledger(page: Page) {
  return page.evaluate(() => {
    const town = JSON.parse(localStorage.getItem('willowbrook-town-v1')!);
    return {
      coins: town.coins,
      wheat: town.inventory.wheat,
      harvests: town.harvests,
    };
  });
}

test('a real trip and visible work at the wheat field precede the saved reward', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const maya = page.locator('.wb-hero[data-actor="maya"]');
  const field = page.getByRole('button', {
    name: /Wheat field, plot 1, Ready to collect/,
  });
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  await expect(field).toBeEnabled();
  const starting = await ledger(page);
  const plot = await field.evaluate((site) => ({
    x: parseFloat(site.style.left) / 100,
    y: parseFloat(site.style.top) / 100,
  }));

  const observation = page.evaluate(async (harvests) => {
    const plane = document.querySelector<HTMLElement>('.wb-map-plane')!;
    const started = performance.now();
    const samples: {
      ms: number;
      phase: string;
      activity: string;
      art: string;
      frame: number;
      x: number;
      y: number;
      harvests: number;
      wheat: number;
      coins: number;
    }[] = [];
    while (performance.now() - started < 18000) {
      const hero = document.querySelector<HTMLElement>(
        '.wb-hero[data-actor="maya"]',
      )!;
      const ground = plane.getBoundingClientRect();
      const rect = hero.getBoundingClientRect();
      const image = hero.querySelector<HTMLImageElement>('.wb-hero-frame img')!;
      const town = JSON.parse(localStorage.getItem('willowbrook-town-v1')!);
      samples.push({
        ms: Math.round(performance.now() - started),
        phase: hero.dataset.phase ?? '',
        activity: hero.dataset.activity ?? '',
        art: image.getAttribute('src') ?? '',
        frame: Math.round(
          -new DOMMatrixReadOnly(getComputedStyle(image).transform).m41 /
            image.parentElement!.clientWidth,
        ),
        x: (rect.left - ground.left) / ground.width,
        y: (rect.top - ground.top) / ground.height,
        harvests: town.harvests,
        wheat: town.inventory.wheat,
        coins: town.coins,
      });
      if (town.harvests > harvests && hero.dataset.phase === 'idle') break;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    }
    return samples;
  }, starting.harvests);
  const target = await field.boundingBox();
  await field.click();
  // A repeated input during the trip should pay for a single harvest.
  await page.mouse.click(
    target!.x + target!.width / 2,
    target!.y + target!.height / 2,
  );
  const samples = await observation;
  const walk = samples.filter((p) => p.phase === 'walking');
  const work = samples.filter(
    (p) => p.phase === 'working' && p.activity === 'harvest',
  );
  const paid = samples.find((p) => p.harvests !== starting.harvests);
  await info.attach('observed-field-job', {
    contentType: 'application/json',
    body: JSON.stringify({
      walking: walk[0],
      arrival: work[0],
      lastWork: work.at(-1),
      paid,
    }),
  });
  expect(walk.length).toBeGreaterThan(2);
  expect(work.length).toBeGreaterThan(2);
  expect(paid).toBeDefined();
  const departure = walk[0];
  const arrival = work[0];
  expect(
    Math.hypot(arrival.x - departure.x, arrival.y - departure.y),
  ).toBeGreaterThan(0.012);
  expect(work.at(-1)!.ms - arrival.ms).toBeGreaterThan(150);
  expect(Math.abs(arrival.x - plot.x)).toBeLessThan(0.06);
  expect(arrival.y).toBeGreaterThan(plot.y - 0.015);
  expect(arrival.y).toBeLessThan(plot.y + 0.1);
  expect(arrival.art).not.toBe(departure.art);
  expect(new Set(work.map((sample) => sample.frame)).size).toBeGreaterThan(1);
  expect(paid!.ms).toBeGreaterThan(arrival.ms);
  for (const p of samples.filter((p) => p.ms <= arrival.ms)) {
    expect([p.wheat, p.coins]).toEqual([starting.wheat, starting.coins]);
  }
  const expected = {
    coins: starting.coins + 3,
    wheat: starting.wheat + 3,
    harvests: starting.harvests + 1,
  };
  await expect.poll(() => ledger(page)).toEqual(expected);
  await page.reload();
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  expect(await ledger(page)).toEqual(expected);
});

test('Maya waits for the player and canceling a walk to work leaves the crop available', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const maya = page.locator('.wb-hero[data-actor="maya"]');
  const field = page.getByRole('button', {
    name: /Wheat field, plot 1, Ready to collect/,
  });
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  await expect(field).toBeEnabled();
  const before = await ledger(page);
  const idlePositions = await maya.evaluate(async (actor) => {
    const points: string[] = [];
    const until = performance.now() + 800;
    while (performance.now() < until) {
      const ground = actor.getBoundingClientRect();
      points.push(`${ground.x.toFixed(1)},${ground.y.toFixed(1)}`);
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    }
    return [...new Set(points)];
  });
  expect(idlePositions).toHaveLength(1);
  await field.click();
  await expect(maya).toHaveAttribute('data-phase', 'walking');
  await page.getByRole('button', { name: /cancel/i }).click();
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  await expect(field).toBeEnabled();
  expect(await ledger(page)).toEqual(before);
});

test('Mochi can investigate a wrong lead and then find the keepsake on the village green', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const hero = page.locator('.wb-hero[data-actor="maya"]');
  await expect(hero).toHaveAttribute('data-phase', 'idle');
  const before = await ledger(page);
  const discoveries = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('willowbrook-town-v1')!).trail
          .finds as number,
    );
  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Follow a scent' })
    .click();
  const clues = page.getByRole('complementary', { name: 'Mochi’s trail' });
  await expect(clues).toContainText('Freshly cut grass');
  const benchPin = page.getByRole('button', {
    name: 'Let Mochi investigate park bench',
  });
  await expect(benchPin).toHaveCSS('width', '42px');
  await expect(benchPin.locator('span')).toBeHidden();
  const leaveTrail = clues.getByRole('button', {
    name: 'Leave the scent trail',
  });
  expect((await leaveTrail.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  const wrongLead = clues.getByRole('button', { name: 'Park bench' });
  await benchPin.click();
  await expect(hero).toHaveAttribute('data-activity', 'sniff', {
    timeout: 10000,
  });
  await expect(hero.locator('.wb-hero-frame img')).toHaveAttribute(
    'src',
    /maya-sniff\.webp$/,
  );
  await expect(wrongLead).toBeDisabled();
  expect(await discoveries()).toBe(0);
  const correct = clues.getByRole('button', { name: 'Village green' });
  await expect(correct).toBeEnabled();
  await correct.click();
  await expect(hero).toHaveAttribute('data-activity', 'sniff', {
    timeout: 10000,
  });
  expect(await discoveries()).toBe(0);
  await expect.poll(discoveries).toBe(1);
  expect(await ledger(page)).toEqual(before);
  await expect(page.locator('.wb-toast img')).toHaveAttribute(
    'src',
    '/town/finds/green.webp',
  );
  await page.reload();
  await expect(hero).toHaveAttribute('data-phase', 'idle');
  expect(await discoveries()).toBe(1);
  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  const entry = page.getByRole('region', { name: 'Mochi’s trail' });
  await expect(entry).toContainText('Picnic bell');
  await expect(entry).toContainText('Latest find · Riverbend');
  await expect
    .poll(() =>
      entry
        .locator('img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(144);
});
