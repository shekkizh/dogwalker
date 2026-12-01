import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('a recovering tab preserves both its exportable town and a newer durable save', async ({
  page,
  context,
}, info) => {
  await page.goto('/');
  const pinned = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await expect(
    pinned.getByRole('button', { name: 'Visit wheat field' }),
  ).toBeEnabled();
  const second = await context.newPage();
  await second.goto('/');
  await expect(
    second.getByRole('button', { name: 'Town settings' }),
  ).toBeEnabled();

  // Simulate a temporarily exhausted local-storage quota in the first tab.
  await page.evaluate(() => {
    sessionStorage.setItem('test-quota', 'full');
    const setItem = Object.getOwnPropertyDescriptor(
      Storage.prototype,
      'setItem',
    )!.value as Storage['setItem'];
    Storage.prototype.setItem = function (key, value) {
      if (
        this === localStorage &&
        sessionStorage.getItem('test-quota') === 'full'
      ) {
        throw new DOMException('Test quota exceeded', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
  });
  await pinned.getByRole('button', { name: 'Visit wheat field' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Collect 3 wheat' })
    .click();
  await expect(page.locator('.wb-storage-alert')).toContainText(
    'Storage is unavailable',
  );

  await second
    .getByRole('navigation', { name: 'Town tools' })
    .getByRole('button', { name: /Orders/ })
    .click();
  const picnic = second
    .getByRole('article')
    .filter({ has: second.getByRole('heading', { name: 'Orchard picnic' }) });
  await picnic.getByRole('button', { name: 'Deliver order' }).click();
  await expect(page.locator('.wb-storage-alert')).toContainText(
    'Another tab saved a different town',
  );
  await page.evaluate(() => sessionStorage.removeItem('test-quota'));
  await pinned.getByRole('button', { name: 'Deliver order' }).click();

  await page.getByRole('button', { name: 'Town settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export town' }).click();
  const file = info.outputPath('volatile-town.json');
  await (await download).saveAs(file);
  const local = JSON.parse(await readFile(file, 'utf8'));
  expect(local.harvests).toBe(1);
  expect(local.coins).toBe(243);
  expect(local.delivered).toBe(0);
  const saved = await second.evaluate(() =>
    JSON.parse(localStorage.getItem('willowbrook-town-v1')!),
  );
  expect(saved.coins).toBe(284);
  expect(saved.harvests).toBe(0);
  expect(saved.delivered).toBe(1);
});
