import { expect, test } from '@playwright/test';
import {
  applyAction,
  createTown,
  districtName,
} from '../../lib/town/simulation';

test('each hometown has its own illustrated working neighbor and a local visit on its board', async ({
  browser,
}) => {
  let now = Date.now() - 86400000;
  let town = createTown(now);
  town.coins = 10000;
  const homes = [
    'Etta',
    'Cora',
    'Davy',
    'Pip',
    'Fenn',
    'Mabel',
    'Saffron',
    'Hal',
  ];
  for (const [id, name] of homes.entries()) {
    if (id) {
      const result = applyAction(town, { type: 'expand' }, ++now);
      expect(result.ok, result.message).toBe(true);
      town = result.town;
    }
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    await page.addInitScript(
      (raw) => localStorage.setItem('willowbrook-town-v1', raw),
      JSON.stringify(town),
    );
    await page.goto('/');
    const map = page.getByRole('region', {
      name: districtName(id) + ' interactive map',
    });
    const contact = map.getByRole('button', {
      name: new RegExp('^Meet ' + name + ' ·'),
    });
    await expect(contact.locator('img')).toHaveJSProperty('naturalWidth', 512);
    await expect(contact.locator('img')).toHaveCSS('animation-name', 'none');
    if (id === 2) {
      await expect(map.getByRole('button', { name: /^Meet Ravi/ })).toHaveCount(
        0,
      );
      await contact.click();
      await expect(page.getByRole('dialog', { name })).toContainText(
        'teaspoon',
      );
      await page.getByRole('button', { name: 'Close panel' }).click();
    }
    await page
      .getByRole('button', { name: 'Village board', exact: true })
      .click();
    const board = page.getByRole('dialog', { name: 'Village board' });
    await expect(
      board.getByRole('heading', { name: new RegExp('^' + name + ' ·') }),
    ).toBeVisible();
    await expect(
      board.getByRole('heading', { name: 'Requests across Willowbrook' }),
    ).toBeVisible();
    const meet = board.getByRole('button', {
      name: 'Meet ' + name,
      exact: true,
    });
    await meet.click();
    const speech = page.getByRole('dialog', { name, exact: true });
    await expect(speech).toBeVisible();
    await expect(speech.locator('img')).toHaveAttribute(
      'src',
      '/town/neighbors/' + name.toLowerCase() + '.webp',
    );
    await speech
      .getByRole('button', { name: 'Visit the village green' })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'The village green' }),
    ).toBeVisible();
    await page.close();
  }
});
