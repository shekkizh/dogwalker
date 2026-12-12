import { expect, test } from '@playwright/test';

const reviewUrl = process.env.WILLOWBROOK_CRITIC_URL;
if (reviewUrl) test.use({ baseURL: reviewUrl });

async function workingVillage(clock: number) {
  const { createTown, applyAction } = await import('../../lib/town/simulation');
  let town = createTown(clock);
  for (const action of [
    { type: 'collect', plot: 0 },
    { type: 'produce', plot: 2 },
    { type: 'hostGathering', district: 0, kind: 'makers', round: 1 },
  ] as const) {
    const result = applyAction(town, action, clock);
    expect(result.ok, result.message).toBe(true);
    town = result.town;
  }
  return town;
}

test('a gathering worker keeps their journey when the bakery finishes', async ({
  page,
}) => {
  const clock = Date.now();
  const town = await workingVillage(clock);
  await page.clock.install({ time: clock });
  await page.addInitScript((save) => {
    localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.goto('/town');
  const baker = page.locator('[data-actor="baker"]');
  const gardener = page.locator('[data-actor="gardener"]');
  await expect(baker).toHaveCount(1);
  await expect(gardener).toHaveCount(1);
  const currentWorker = await gardener.elementHandle();
  const readyAt = town.districts[0].plots[2]!.readyAt!;
  await page.clock.fastForward(readyAt - clock + 1100);
  await expect(baker).toHaveCount(0);
  await expect(gardener).toHaveCount(1);
  expect(await currentWorker!.evaluate((actor) => actor.isConnected)).toBe(
    true,
  );
});

test('Riverbend residents and wildlife outgrow the original repeating trips', async ({
  page,
}, info) => {
  test.skip(
    process.env.WILLOWBROOK_LIFE_SOAK !== '1',
    'Enable WILLOWBROOK_LIFE_SOAK=1 for the minute-long ambient-life review.',
  );
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const town = await workingVillage(Date.now());
  await page.addInitScript(
    (save) => localStorage.setItem('willowbrook-town-v1', save),
    JSON.stringify(town),
  );
  await page.goto('/town');
  await expect(
    page.getByRole('button', { name: 'Town settings' }),
  ).toBeEnabled();
  const maya = page.locator('.wb-hero[data-actor="maya"]');
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const heroStart = await maya.getAttribute('data-x');

  const observations = await page.evaluate(async () => {
    // A phase offset cannot fix the previous schedules. Compare the actual
    // painted position over an entire window one former period later.
    const oldPeriods = { gardener: 30, ducks: 41, swallow: 15 };
    const tracks = Object.entries(oldPeriods).map(([name, period]) => {
      return {
        name,
        period,
        selector: `[data-actor="${name}"] .wb-film-window`,
        points: [] as { t: number; x: number; y: number }[],
      };
    });
    const map = document.querySelector<HTMLElement>('.wb-map-plane')!;
    const scale = map.getBoundingClientRect().width;
    const started = performance.now();
    while (performance.now() - started < 52000) {
      const t = (performance.now() - started) / 1000;
      for (const { selector, points } of tracks) {
        const actor = document.querySelector<HTMLElement>(selector);
        if (!actor || !actor.offsetWidth)
          throw new Error(`Missing rendered actor: ${selector}`);
        const rect = actor.getBoundingClientRect();
        points.push({ t, x: rect.x + rect.width / 2, y: rect.bottom });
      }
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
    return tracks.map(({ name, period, points }) => {
      let traveled = 0;
      let later = 0;
      const discrepancies = [];
      for (let i = 1; i < points.length; i++) {
        const previous = points[i - 1];
        const current = points[i];
        traveled += Math.hypot(current.x - previous.x, current.y - previous.y);
        if (current.t > 10) continue;
        const matchAt = current.t + period;
        while (later + 1 < points.length && points[later + 1].t < matchAt)
          later++;
        const a = points[later];
        const b = points[later + 1];
        if (!b || b.t - a.t > 0.7) continue;
        const mix = (matchAt - a.t) / (b.t - a.t);
        discrepancies.push(
          Math.hypot(
            current.x - (a.x + (b.x - a.x) * mix),
            current.y - (a.y + (b.y - a.y) * mix),
          ) / scale,
        );
      }
      discrepancies.sort((a, b) => a - b);
      return {
        name,
        distanceInMapWidths: traveled / scale,
        pairs: discrepancies.length,
        medianDifferenceInMapWidths:
          discrepancies[Math.floor(discrepancies.length / 2)],
      };
    });
  });
  await expect(maya).toHaveAttribute('data-x', heroStart!);
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  await info.attach('ambient-trajectories', {
    contentType: 'application/json',
    body: JSON.stringify(observations),
  });
  for (const actor of observations) {
    expect(actor.pairs, actor.name).toBeGreaterThan(20);
    expect(actor.distanceInMapWidths, actor.name).toBeGreaterThan(0.025);
  }
  expect(
    observations.filter((actor) => actor.medianDifferenceInMapWidths > 0.005)
      .length,
  ).toBeGreaterThanOrEqual(2);
});

test('a busy harbor assigns the bakery and guild to distinct workers', async ({
  page,
}) => {
  const { applyAction, createPlot, createTown } =
    await import('../../lib/town/simulation');
  const now = Date.now();
  let town = { ...createTown(now), coins: 1000000 };
  for (let id = 1; id <= 10; id++)
    town = applyAction(town, { type: 'expand' }, now).town;
  town.districts[10].plots[0] = createPlot('bakery', now);
  town.inventory.wheat = 10;
  for (const [index, goal] of town.region!.goals.entries()) {
    goal.district = index === 0 ? 0 : 10;
    goal.progress = goal.required;
  }
  const guild = applyAction(
    town,
    { type: 'commissionWork', kind: 'guild', chapter: 1 },
    now,
  );
  expect(guild.ok, guild.message).toBe(true);
  town = guild.town;
  const batch = applyAction(
    town,
    { type: 'produce', plot: 0, district: 10 },
    now,
  );
  expect(batch.ok).toBe(true);
  await page.clock.install({ time: now });
  await page.addInitScript(
    (save) => localStorage.setItem('willowbrook-town-v1', save),
    JSON.stringify(batch.town),
  );
  await page.goto('/town');
  const baker = page.locator('[data-actor="baker"]');
  const gardener = page.locator('[data-actor="gardener"]');
  await expect(baker).toHaveCount(1);
  await expect(baker).toHaveAttribute('data-resident', '10:oven');
  await expect(gardener).toHaveCount(1);
  await expect(gardener).toHaveAttribute('data-resident', '10:public-work');
  const readyAt = batch.town.districts[10].plots[0]!.readyAt!;
  await page.clock.fastForward(readyAt - now + 1100);
  await expect(baker).toHaveCount(1);
  await expect(baker).toHaveAttribute('data-resident', '10:public-work');
  await expect(gardener).toHaveCount(0);
});
