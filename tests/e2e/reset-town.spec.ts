import { expect, test, type Page } from '@playwright/test';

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
  await page.goto('/');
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
  await second.goto('/');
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
  const fresh = await readTown(page);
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
  await page.getByRole('button', { name: 'Town settings' }).click();
  await expect(
    page.getByRole('button', { name: 'Review previous town' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Close panel' }).click();
  await story(page).getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await expect.poll(async () => (await readTown(page)).harvests).toBe(1);
});

test('a changed town needs a new confirmation and a failed write preserves its progress and backups', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await reviewReset(page);
  const second = await context.newPage();
  await second.goto('/');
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
      if (this === localStorage && name === key)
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
  expect(keys['willowbrook-last-reset']).toBeUndefined();
});
