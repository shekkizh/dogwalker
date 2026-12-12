import { expect, test } from '@playwright/test';
import { applyAction, createTown } from '../../lib/town/simulation';

test('story panels follow district travel and a pre-ticket restore in another tab', async ({
  context,
  page,
}) => {
  const beforeFerry = createTown(1);
  beforeFerry.inventory.bread = 2;
  beforeFerry.districts[0].commons = {
    kind: 'garden',
    visits: 2,
    last: 1,
    memories: [true, true],
  };
  const delivery = applyAction(beforeFerry, { type: 'deliver', slot: 2 }, 2);
  expect(delivery.town.journal.ferry).toBe('invited');
  await page.addInitScript((save) => {
    localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(delivery.town));
  await page.goto('/town');
  const other = await context.newPage();
  await other.goto('/town');

  await page.getByRole('button', { name: 'Read Ravi’s invitation' }).click();
  await other.getByRole('button', { name: 'Read Ravi’s invitation' }).click();
  await other
    .getByRole('button', { name: 'Open Clover Meadow · 270 coins' })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('complementary', { name: 'Village green story' }),
  ).toContainText('The blossom count');
  await page.keyboard.press('3');
  await expect(
    page.getByRole('dialog', { name: 'Village board' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  await page.getByRole('button', { name: 'Take Iona’s ferry' }).click();
  await page.getByRole('button', { name: 'Board the ferry' }).click();
  await other.getByRole('button', { name: 'Town settings' }).click();
  await other.getByLabel('Choose town save file').setInputFiles({
    name: 'before-the-ferry.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(beforeFerry)),
  });
  await other.getByRole('button', { name: 'Replace town' }).click();
  const journal = page.getByRole('dialog', { name: 'Maya’s journal' });
  await expect(journal).toBeVisible();
  await expect(
    journal.getByRole('button', { name: 'Take Iona’s ferry' }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('3');
  await expect(
    page.getByRole('dialog', { name: 'Village board' }),
  ).toBeVisible();
});
