import { expect, test } from '@playwright/test';
import { applyAction, createTown } from '../../lib/town/simulation';

test('a returning player can inspect work at the site and see an outdoor shift pause in the rain', async ({
  page,
}) => {
  // This Riverbend morning has seedling trays outdoors and a supper table indoors.
  let town = createTown(19);
  town.crew.trust = 5;
  town.crew.hired = ['theo', 'bea'];
  for (const action of [
    { type: 'advanceCrew', day: 1, bell: 0 },
    { type: 'assignCrew', day: 1, bell: 1, job: 1, worker: 'theo' },
    { type: 'assignCrew', day: 1, bell: 1, job: 2, worker: 'maya' },
  ] as const) {
    const next = applyAction(town, action, 20);
    expect(next.ok, next.message).toBe(true);
    town = next.town;
  }
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(town));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  const theo = page.locator('.wb-crew-neighbor[data-worker="theo"]');
  const maya = page.locator('.wb-hero');
  const chip = theo.locator('summary');
  await expect(theo.locator('.wb-crew-work')).toBeVisible();
  await expect(theo.locator('.wb-crew-work')).toHaveCSS(
    'animation-name',
    'none',
  );
  await chip.click();
  await expect(
    theo.getByText('Prick out the seedlings', { exact: true }),
  ).toBeVisible();
  await expect(
    theo.getByText('4h of work left', { exact: true }),
  ).toBeVisible();
  await chip.click();
  await expect(maya.locator('.wb-hero-task')).toHaveText(
    'Set the supper table',
  );
  const board = page.getByRole('button', {
    name: 'Village board',
    exact: true,
  });
  await board.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await page.getByRole('button', { name: 'Work until noon' }).click();
  const hall = page.getByRole('article', {
    name: 'Open the dry hall',
    exact: true,
  });
  await hall.getByRole('combobox').selectOption('bea');
  await hall
    .getByRole('button', { name: 'Send Bea on Open the dry hall' })
    .click();
  await page.keyboard.press('Escape');
  // The hall sits behind the wheat field. Its plot hit box must leave Bea's note clickable.
  const bea = page.locator('.wb-crew-neighbor[data-worker="bea"]');
  await bea.locator('summary').click();
  await expect(
    bea.getByText('Open the dry hall', { exact: true }),
  ).toBeVisible();
  await expect(chip).toContainText('Held');
  await expect(theo.locator('.wb-crew-work')).toHaveCount(0);
  await expect(maya).toHaveAttribute('data-shift', 'working');
  await page.reload();
  await expect(chip).toContainText('Held');
  await chip.click();
  await expect(
    theo.getByText('Waiting for the weather to clear'),
  ).toBeVisible();
  await board.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await page.getByRole('button', { name: 'Work until 2 pm' }).click();
  await page.keyboard.press('Escape');
  await expect(chip).toContainText('2h');
  await expect(theo.locator('.wb-crew-work')).toBeVisible();
  await expect(maya.locator('.wb-hero-task')).toHaveCount(0);
});
