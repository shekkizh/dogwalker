import { expect, test } from '@playwright/test';

test('a small tablet can reach the district and camera controls with Notices in the open toolbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 650 });
  await page.goto('/town');
  await page.getByRole('button', { name: 'Town tools', exact: true }).click();
  const dock = await page
    .getByRole('navigation', { name: 'Town tools' })
    .boundingBox();
  for (const name of ['District 1 Riverbend', 'Zoom in']) {
    const control = await page
      .getByRole('button', { name, exact: true })
      .boundingBox();
    expect(control!.y + control!.height).toBeLessThanOrEqual(dock!.y);
  }
  await page.getByRole('button', { name: 'Village board' }).click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Village board' }),
  ).toBeVisible();
});

test('Maya can leave a shift to help on the farm, and the withdrawn request stays closed', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  const board = page.getByRole('button', {
    name: 'Village board',
    exact: true,
  });
  const sheet = page.getByRole('dialog', { name: 'Village board' });
  const field = page.getByRole('button', {
    name: /Wheat field, plot 1, Ready to collect/,
  });
  await board.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await sheet
    .getByRole('button', { name: 'Send Maya on Mochi’s morning walk' })
    .click();
  await expect(sheet.getByText(/Maya on the job/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('complementary', { name: 'Maya’s shift' }),
  ).toContainText('Mochi’s morning walk');
  await field.click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Call Maya back' }).click();
  await sheet.getByRole('button', { name: 'Keep working' }).click();
  await expect(sheet.getByText(/Maya on the job/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Call Maya back' }).click();
  await sheet.getByRole('button', { name: 'End request' }).click();
  await page.keyboard.press('Escape');
  await field.click();
  await expect(field).toHaveCount(0);
  await page.reload();
  await board.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await sheet.getByText('Day’s record · 1').click();
  await expect(sheet.getByText('Withdrawn for today')).toBeVisible();
});

test('a new walker can take a dated village request and resume the same shift', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/town');
  const noticeboard = page.getByRole('button', {
    name: 'Village board',
    exact: true,
  });
  const sheet = page.getByRole('dialog', { name: 'Village board' });
  await noticeboard.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Day 1 · 8 am' }),
  ).toBeVisible();
  const dispatch = sheet.locator('.shift-dispatch-button:enabled').first();
  await expect(dispatch).toBeInViewport({ ratio: 1 });
  const request = await dispatch.getAttribute('aria-label');
  expect(request).toMatch(/^Send Maya on /);
  const title = request!.replace('Send Maya on ', '');
  await dispatch.click();
  const card = sheet.getByRole('article', { name: title, exact: true });
  await expect(card.getByText(/Maya on the job/)).toBeVisible({
    timeout: 20000,
  });
  await page.reload();
  await noticeboard.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await expect(card.getByText(/Maya on the job/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Work until 10 am' }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Day 1 · 10 am' }),
  ).toBeVisible();
  const bulletin = await sheet.locator('.shift-bulletin').innerText();
  await page.reload();
  await noticeboard.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await expect(sheet.locator('.shift-bulletin')).toHaveText(bulletin);
  await expect(
    sheet.getByRole('heading', { name: 'Day 1 · 10 am' }),
  ).toBeVisible();
});

test('the first hire can take a second request alongside Maya and both return after a reload', async ({
  page,
}) => {
  const { applyAction, createTown } = await import('../../lib/town/simulation');
  const { getCrewBoard } = await import('../../lib/town/crew');
  // Play through the two solo favors and evening bell to reach a fresh hiring day.
  let town = createTown(1);
  let board = getCrewBoard(town);
  let time = 1;
  while (board.day === 1) {
    const job = board.jobs[board.bell === 0 ? 0 : 2];
    if (job.status === 'open' && job.options.some((option) => !option.reason)) {
      const result = applyAction(
        town,
        {
          type: 'assignCrew',
          day: board.day,
          bell: board.bell,
          job: job.id,
          worker: 'maya',
        },
        ++time,
      );
      expect(result.ok, result.message).toBe(true);
      town = result.town;
    }
    const next = applyAction(
      town,
      { type: 'advanceCrew', day: board.day, bell: board.bell },
      ++time,
    );
    expect(next.ok, next.message).toBe(true);
    town = next.town;
    board = getCrewBoard(town);
  }
  expect(board.trust).toBe(2);
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(town));
  await page.goto('/town');
  const open = page.getByRole('button', {
    name: 'Village board',
    exact: true,
  });
  const sheet = page.getByRole('dialog', { name: 'Village board' });
  await open.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await sheet
    .getByRole('button', { name: 'June is available to hire' })
    .click();
  await sheet.getByRole('button', { name: 'Hire June · 30 coins' }).click();
  await expect(sheet.getByRole('article', { name: 'June' })).toContainText(
    'On the crew',
  );
  await sheet.getByRole('button', { name: 'Requests', exact: true }).click();
  const garden = sheet.getByRole('article', { name: board.jobs[1].title });
  await garden.getByRole('combobox').selectOption('june');
  await garden.getByRole('button', { name: /^Send June/ }).click();
  await expect(garden).toContainText('June on the job');
  await sheet
    .getByRole('article', { name: board.jobs[0].title })
    .getByRole('button', { name: /^Send Maya/ })
    .click();
  await expect(sheet.getByText('2 requests underway')).toBeVisible({
    timeout: 20000,
  });
  await page.reload();
  await open.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await expect(sheet.getByText('2 requests underway')).toBeVisible();
  await sheet.getByRole('button', { name: 'Work until 10 am' }).click();
  await expect(sheet.locator('.shift-bulletin')).toContainText('June finished');
  await sheet.getByRole('button', { name: /(?:Work|Wait) until noon/ }).click();
  await expect(sheet.locator('.shift-bulletin')).toContainText(
    'The forgotten hamper',
  );
});

test('Maya can sign a town priority, open the next day and return to the signed term', async ({
  page,
}) => {
  const sim = await import('../../lib/town/simulation');
  let town = sim.createTown(17);
  // Saved town with the required nomination at the end of the shift.
  town.crew.hired = ['june', 'theo'];
  town.crew.trust = 16;
  town.crew.councilJobs = 3;
  for (let bell = 0; bell < 5; bell++) {
    const result = sim.applyAction(
      town,
      { type: 'advanceCrew', day: 1, bell },
      bell + 18,
    );
    expect(result.ok).toBe(true);
    town = result.town;
  }
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(town));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  const open = page.getByRole('button', {
    name: 'Village board',
    exact: true,
  });
  const board = page.getByRole('dialog', { name: 'Village board' });
  await open.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await board.getByRole('button', { name: 'Take office' }).click();
  const tomorrow = board.getByRole('button', { name: 'Open day 2' });
  await expect(board.locator('.shift-rank')).toHaveText('Mayor');
  await expect(tomorrow).toBeDisabled();
  await board.getByRole('button', { name: 'Choose a town priority' }).click();
  await board.getByRole('button', { name: 'Choose Public pantry' }).click();
  await expect(board.getByText('0 of 3 mandates completed')).toBeVisible();
  await board.getByRole('button', { name: 'Requests', exact: true }).click();
  await tomorrow.click();
  await expect(
    board.getByRole('heading', { name: 'Day 2 · 8 am' }),
  ).toBeVisible();
  await expect(board.getByText('Town mandate', { exact: true })).toBeVisible();
  await page.reload();
  await open.click();
  await page.getByRole('button', { name: 'Crew shifts', exact: true }).click();
  await board.getByRole('button', { name: 'Council', exact: true }).click();
  await expect(board.getByText('Public pantry', { exact: true })).toBeVisible();
  await expect(board.getByText('0 of 3 mandates completed')).toBeVisible();
});
