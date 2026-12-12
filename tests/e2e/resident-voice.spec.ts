import { expect, test } from '@playwright/test';

test('residents speak on request and yield to the next speaker', async ({
  page,
}) => {
  const recordings: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/town/voices/')) recordings.push(request.url());
  });
  await page.goto('/town');
  const opening = page.getByRole('complementary', {
    name: 'Village green story',
  });
  const listen = opening.getByRole('button', {
    name: 'Listen to Bea · AI voice',
  });
  await expect(listen).toBeVisible();
  expect(recordings).toEqual([]);
  const firstPlay = page.waitForResponse(
    (response) =>
      response.url().endsWith('/bea-the-morning-market.mp3') && response.ok(),
  );
  await listen.click();
  await firstPlay;
  await expect(
    opening.getByRole('button', { name: 'Stop Bea’s voice' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  const board = page.getByRole('dialog', { name: 'Village board' });
  await board
    .getByRole('button', { name: 'Listen to Ravi · AI voice' })
    .click();
  await expect(
    board.getByRole('button', { name: 'Stop Ravi’s voice' }),
  ).toBeVisible();
  await board
    .getByRole('button', { name: 'Listen to Iona · AI voice' })
    .click();
  await expect(
    board.getByRole('button', { name: 'Listen to Ravi · AI voice' }),
  ).toBeVisible();
  await board.getByRole('button', { name: 'Stop Iona’s voice' }).click();
  await expect(
    board.getByRole('button', { name: 'Listen to Iona · AI voice' }),
  ).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Town settings' }).click();
  await page.getByRole('switch', { name: 'Game sounds' }).click();
  await page.keyboard.press('Escape');
  await expect(listen).toHaveCount(0);
  await expect(
    opening.getByRole('button', { name: 'Harvest 3 wheat' }),
  ).toBeEnabled();
});
