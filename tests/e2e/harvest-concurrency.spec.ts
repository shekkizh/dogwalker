import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Town } from '../../lib/town/simulation';
import { openTownTools } from './town-tools';

async function exportTabTown(page: Page): Promise<Town> {
  await page.getByRole('button', { name: 'Town settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export town' }).click();
  return JSON.parse(
    await readFile((await (await download).path())!, 'utf8'),
  ) as Town;
}

test('a harvest ordered in a suspended tab cannot collect a replacement batch already earned by another player', async ({
  page: waiting,
  context,
}, info) => {
  const winning = await context.newPage();
  const ripeField = (page: Page) =>
    page.getByRole('button', { name: 'Wheat field, plot 1, Ready to collect' });
  await waiting.goto('/town');
  await expect(ripeField(waiting)).toBeEnabled();
  await openTownTools(waiting);
  await winning.goto('/town');
  await expect(ripeField(winning)).toBeEnabled();
  await openTownTools(winning);
  const initial: Town = await waiting.evaluate(() =>
    JSON.parse(localStorage.getItem('willowbrook-town-v1')!),
  );
  try {
    await ripeField(waiting).click();
    await expect(waiting.locator('[data-actor="maya"]')).toHaveAttribute(
      'data-phase',
      'walking',
    );
    // Headless browsers keep multiple tabs visible. Exercise the same
    // visibility event the game receives when a player backgrounds this tab.
    await waiting.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        value: true,
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await ripeField(winning).click();
    await expect(
      winning.getByRole('progressbar', { name: 'Town level progress' }),
    ).toHaveAttribute('value', '4');
    await expect(
      winning.getByRole('button', {
        name: 'Wheat field, plot 1, In production',
      }),
    ).toBeVisible();
    await expect(ripeField(winning)).toBeVisible({ timeout: info.timeout });
    await expect(waiting.locator('[data-actor="maya"]')).toHaveAttribute(
      'data-phase',
      'walking',
    );
  } finally {
    await waiting.bringToFront();
    await waiting.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
  await expect(
    waiting.getByText(
      'That plot changed before Maya finished. Its current batch is safe.',
    ),
  ).toBeVisible();
  // Exports use each mounted tab's state. Reading localStorage twice would
  // check the shared disk record without detecting a stale screen.
  for (const page of [waiting, winning]) {
    await expect(ripeField(page)).toBeEnabled();
    await expect(
      page.getByRole('progressbar', { name: 'Town level progress' }),
    ).toHaveAttribute('value', '4');
  }
  const slowTown = await exportTabTown(waiting);
  const fastTown = await exportTabTown(winning);
  expect(slowTown).toEqual(fastTown);
  expect(fastTown.harvests).toBe(initial.harvests + 1);
  expect(fastTown.xp).toBe(initial.xp + 4);
  expect(fastTown.coins).toBe(initial.coins + 3);
  expect(fastTown.inventory).toEqual({
    ...initial.inventory,
    wheat: initial.inventory.wheat + 3,
  });
  expect(fastTown.revision).toBe(initial.revision + 1);
});
