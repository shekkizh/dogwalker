import { expect, test } from '@playwright/test';
import { openTownTools } from './town-tools';
import {
  applyAction,
  createTown,
  districtName,
} from '../../lib/town/simulation';

test('a mature town can find distant districts on a phone', async ({
  page,
}) => {
  const now = Date.now();
  let town = { ...createTown(now), coins: 1000000 };
  for (let id = 1; id < 101; id++) {
    const result = applyAction(town, { type: 'expand' }, now);
    expect(result.ok).toBe(true);
    town = result.town;
  }
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(town));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/town');
  await expect(
    page.getByRole('button', { name: 'Town tools', exact: true }),
  ).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('button', { name: 'Explore', exact: true }),
  ).toBeHidden();
  const tools = await openTownTools(page);
  await tools.getByRole('button', { name: 'Explore', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('97–101 of 101 districts')).toBeVisible();
  await dialog.getByRole('button', { name: 'Previous districts' }).click();
  await expect(dialog.locator('.wb-district-list > button')).toHaveCount(8);
  const search = dialog.getByRole('searchbox', { name: 'Find a district' });
  await search.fill('absent village');
  await expect(dialog.getByText('No matching districts')).toBeVisible();
  await search.fill('clover meadow');
  await expect(dialog.locator('.wb-district-list > button')).toHaveCount(2);
  await dialog.getByRole('button', { name: /^Clover Meadow 1 of/ }).click();
  await expect(
    page.getByRole('region', { name: districtName(1) + ' interactive map' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('region', { name: districtName(1) + ' interactive map' }),
  ).toBeVisible();
});
