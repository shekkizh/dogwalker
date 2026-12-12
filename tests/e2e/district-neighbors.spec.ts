import { expect, test } from '@playwright/test';
import { paintedFigure } from './painted-figure';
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
    await page.goto('/town');
    const map = page.getByRole('region', {
      name: districtName(id) + ' interactive map',
    });
    const contact = map.getByRole('button', {
      name: new RegExp('^Meet ' + name + ' ·'),
    });
    const figure = map.locator('.district-worker .resident-figure img');
    await expect(figure).toHaveJSProperty('naturalWidth', 512);
    await expect(figure).toHaveCSS('animation-name', 'none');
    const [worker, maya, terrainWidth] = await Promise.all([
      paintedFigure(figure),
      paintedFigure(map.locator('.wb-hero-frame img')),
      map
        .locator('.wb-map-terrain')
        .evaluate((img) => img.getBoundingClientRect().width),
    ]);
    // At this camera size the original upright Maya occupies 86% of a 5.2%-wide cell.
    expect(maya.height / terrainWidth).toBeCloseTo(0.86 * 0.052, 3);
    if (name === 'Davy') {
      expect(worker.height / maya.height).toBeLessThan(0.88);
      expect(worker.height / maya.height).toBeGreaterThan(0.78);
    } else {
      expect(worker.height / maya.height).toBeGreaterThan(0.92);
      expect(worker.height / maya.height).toBeLessThan(1.12);
    }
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
