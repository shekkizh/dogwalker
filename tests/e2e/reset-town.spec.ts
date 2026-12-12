import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Town } from '../../lib/town/simulation';

const saveKey = 'willowbrook-town-v1';
const story = (page: Page) =>
  page.getByRole('complementary', { name: 'Village green story' });
const readTown = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);

async function reviewReset(page: Page) {
  await page.getByRole('button', { name: 'Town settings' }).click();
  await page.getByRole('button', { name: 'Reset town' }).click();
  await expect(
    page.getByRole('heading', { name: 'Start over in Riverbend?' }),
  ).toBeFocused();
}

test('a confirmed local reset clears recovery and pending work in both tabs and keeps preferences', async ({
  page,
  context,
}) => {
  await page.goto('/town');
  await story(page).getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await expect(
    story(page).getByRole('button', { name: 'Bring wheat to Bea' }),
  ).toBeEnabled();
  const before = await readTown(page);
  await page.evaluate((key) => {
    localStorage.setItem(key + '-before-restore', localStorage.getItem(key)!);
    localStorage.setItem('willowbrook-maya:0:17:2', '{"x":90,"y":90}');
    localStorage.setItem('willowbrook-motion', 'on');
    localStorage.setItem('willowbrook-sound', 'off');
    localStorage.setItem('other-application-data', 'keep');
  }, saveKey);
  await reviewReset(page);
  await expect(page.getByText(/all open Willowbrook tabs/)).toBeVisible();
  await expect(page.getByText(/cloud backup, exported files/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reset town' })).toBeFocused();
  expect(await readTown(page)).toEqual(before);
  await expect(
    page.getByRole('button', { name: 'Review previous town' }),
  ).toBeVisible();

  const second = await context.newPage();
  await second.goto('/town');
  const deliver = story(second).getByRole('button', {
    name: 'Bring wheat to Bea',
  });
  await expect(deliver).toBeEnabled();
  await second.clock.install();
  await second.clock.pauseAt(new Date(Date.now() + 350));
  await deliver.click();
  await expect(second.locator('.maya-customer')).toContainText(
    'Waiting at the market',
  );
  await second.evaluate(() =>
    sessionStorage.setItem('willowbrook-current-guide', '0/old-pin'),
  );

  await page.getByRole('button', { name: 'Reset town' }).click();
  await page.getByRole('button', { name: 'Erase local town' }).click();
  for (const tab of [page, second]) {
    await expect(
      story(tab).getByRole('button', { name: 'Harvest 3 wheat' }),
    ).toBeEnabled();
    await expect(tab.getByRole('dialog')).toHaveCount(0);
  }
  await second.clock.runFor(6000);
  await second.clock.resume();
  await page.getByRole('button', { name: 'Town settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export town' }).click();
  const fresh = JSON.parse(
    await readFile((await (await download).path())!, 'utf8'),
  ) as Town;
  expect(fresh).toMatchObject({
    generation: before.generation + 1,
    revision: before.revision + 1,
    harvests: 0,
    delivered: 0,
    activeDistrict: 0,
  });
  expect(fresh.districts).toHaveLength(1);
  for (const tab of [page, second]) {
    await tab.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    expect(
      await tab.evaluate(() =>
        sessionStorage.getItem('willowbrook-current-guide'),
      ),
    ).toBeNull();
  }
  const keys = await page.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage)),
  );
  expect(keys[saveKey + '-before-restore']).toBeUndefined();
  expect(keys[saveKey + '-previous']).toBeUndefined();
  expect(
    Object.keys(keys).some((key) => key.startsWith('willowbrook-maya:0:')),
  ).toBe(false);
  expect(JSON.parse(keys['willowbrook-last-visit']).generation).toBe(
    fresh.generation,
  );
  expect(keys['willowbrook-motion']).toBe('on');
  expect(keys['willowbrook-sound']).toBe('off');
  expect(keys['other-application-data']).toBe('keep');
  await expect(
    page.getByRole('button', { name: 'Review previous town' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Close panel' }).click();
  await story(page).getByRole('button', { name: 'Harvest 3 wheat' }).click();
  const handoff = story(page).getByRole('button', {
    name: 'Bring wheat to Bea',
  });
  await expect(handoff).toBeEnabled();
  await page.reload();
  await expect(handoff).toBeEnabled();
});

test('a changed town needs a new confirmation and a failed write preserves its progress and backups', async ({
  page,
  context,
}) => {
  await page.goto('/town');
  await reviewReset(page);
  const second = await context.newPage();
  await second.goto('/town');
  await story(second).getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await expect(
    story(second).getByRole('button', { name: 'Bring wheat to Bea' }),
  ).toBeEnabled();
  const town = await readTown(second);
  await page.getByRole('button', { name: 'Erase local town' }).click();
  await expect(
    page.getByText(
      'Your town changed. Review the new totals and confirm again.',
    ),
  ).toBeVisible();
  expect(await readTown(page)).toEqual(town);
  const copy = await page.evaluate((key) => {
    const recovery = localStorage.getItem(key + '-previous');
    localStorage.setItem(key + '-before-restore', recovery!);
    const set = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem')!
      .value as Storage['setItem'];
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name.startsWith('willowbrook-last-reset'))
        throw new DOMException('Quota', 'QuotaExceededError');
      set.call(this, name, value);
    };
    return recovery;
  }, saveKey);
  await page.getByRole('button', { name: 'Reset town' }).click();
  await page.getByRole('button', { name: 'Erase local town' }).click();
  await expect(
    page.getByText(
      'The local town could not be reset. Check your browser storage and try again.',
    ),
  ).toBeVisible();
  expect(await readTown(page)).toEqual(town);
  const keys = await page.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage)),
  );
  expect(keys[saveKey + '-previous']).toBe(copy);
  expect(keys[saveKey + '-before-restore']).toBe(copy);
  expect(
    Object.keys(keys).some((key) => key.startsWith('willowbrook-last-reset')),
  ).toBe(false);
});

test('a stale harvest cannot replace progress made after a reset without Web Locks', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined });
  });
  await page.goto('/town');
  await reviewReset(page);
  const worker = await context.newPage();
  await worker.goto('/town');
  await worker.evaluate((key) => {
    const set = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem')!
      .value as Storage['setItem'];
    let pause = true;
    Storage.prototype.setItem = function (name, value) {
      // Suspend the real harvest between its save validation and publication.
      if (pause && this === localStorage && name === key + '-previous') {
        pause = false;
        alert('Harvest is ready to write');
      }
      return set.call(this, name, value);
    };
  }, saveKey);
  const pause = worker.waitForEvent('dialog');
  await story(worker).getByRole('button', { name: 'Harvest 3 wheat' }).click();
  const barrier = await pause;
  let released = false;
  async function release() {
    if (released) return;
    released = true;
    await barrier.accept();
  }
  try {
    await page.getByRole('button', { name: 'Erase local town' }).click();
    const dialog = page.getByRole('dialog');
    // A fallback lock may keep reset waiting for the harvest's transaction.
    const resetFinished = await dialog
      .waitFor({ state: 'hidden', timeout: 2000 })
      .then(
        () => true,
        () => false,
      );
    if (!resetFinished) {
      await release();
      const changed = page.getByText(
        'Your town changed. Review the new totals and confirm again.',
      );
      await expect(
        changed.or(
          story(page).getByRole('button', { name: 'Harvest 3 wheat' }),
        ),
      ).toBeVisible();
      if (await changed.isVisible()) {
        await page.getByRole('button', { name: 'Reset town' }).click();
        await page.getByRole('button', { name: 'Erase local town' }).click();
      }
    }
    await expect(dialog).toHaveCount(0);
    await story(page).getByRole('button', { name: 'Harvest 3 wheat' }).click();
    await story(page)
      .getByRole('button', { name: 'Bring wheat to Bea' })
      .click();
    const invitation = (tab: Page) =>
      story(tab).getByRole('button', { name: 'Join Bea for supper' });
    await expect(invitation(page)).toBeVisible();
    await release();
    // The stale write triggers its own reload when it notices the reset.
    // Wait for that navigation before testing a second, manual reload.
    await expect(invitation(worker)).toBeEnabled({ timeout: 10000 });
    await worker.reload();
    await page.reload();
    await expect(invitation(page)).toBeEnabled();
    await expect(invitation(worker)).toBeEnabled();
  } finally {
    await release();
  }
});
