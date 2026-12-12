import { expect, test } from '@playwright/test';

test('map waypoints lead from the field to the handoff and supper on a small phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  const map = page.getByRole('region', { name: 'Riverbend interactive map' });
  const field = map.getByRole('button', { name: /^Wheat field, plot 1/ });
  await expect(field).toHaveAccessibleDescription('For Bea');
  const pin = field.locator('.wb-site-pin');
  await expect(pin.locator('img')).toHaveAttribute(
    'src',
    '/town/ui/wheat.webp',
  );
  await pin.click();
  await expect(field).toHaveAccessibleDescription(/Wheat ready in \d+s/);
  await expect(pin.locator('.wb-cycle-time')).toHaveText(/^\d+s$/);

  const bea = map.getByRole('button', { name: /Meet Bea/ });
  await expect(bea).toHaveAccessibleDescription('Bring wheat to Bea');
  await bea.locator('span[data-waypoint]').click();
  const green = map.getByRole('button', { name: 'Bea’s supper in Riverbend' });
  await expect(green).toHaveAccessibleDescription('Join Bea for supper');
  await green.getByText('Join in').click();
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: 'Open lantern garden' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: 'Open community kitchen' }),
  ).toBeVisible();
});

test('a player short of travel money can earn the fare from the invitation and resume it', async ({
  page,
}) => {
  const { createTown } = await import('../../lib/town/simulation');
  const town = createTown(1);
  town.coins = 240;
  town.districts[0].commons = {
    kind: 'garden',
    visits: 2,
    last: 0,
    memories: [true, true],
  };
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', saved);
  }, JSON.stringify(town));
  await page.goto('/town');
  const letter = page.getByRole('button', { name: 'Read Ravi’s invitation' });
  const sheet = page.getByRole('dialog');
  await letter.click();
  await expect(sheet).toContainText('Earn 30 more coins');
  await sheet.getByRole('button', { name: 'Help Ravi' }).click();
  await page
    .getByRole('complementary', { name: 'Pinned resident order' })
    .getByRole('button', { name: 'Take 44 coins' })
    .click();
  await letter.click();
  await expect(sheet).toContainText('You have 284');
  await sheet
    .getByRole('button', { name: 'Open Clover Meadow · 270 coins' })
    .click();
  await expect(
    page.getByRole('complementary', { name: 'Village green story' }),
  ).toContainText('The blossom count');
});

for (const chapter of [
  {
    venue: 'community kitchen',
    first: 'Bake with Otis',
    second: 'Save Alma a seat',
    start: 'Invite a neighbor',
    ending: 'Otis leaves a stamped loaf for Alma',
  },
  {
    venue: 'lantern garden',
    first: 'Light the market path',
    second: 'Light the station path',
    start: 'Choose a path to light',
    ending: 'Hazel ties flowers to Theo’s station lantern',
  },
]) {
  test(`a new player finishes the ${chapter.venue} story from the map and can return to it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/town');
    const story = page.getByRole('complementary', {
      name: 'Village green story',
    });
    await expect(story.getByRole('heading')).toHaveText(
      'Give Riverbend a meeting place',
    );
    await expect(
      page.getByRole('button', { name: 'Town tools', exact: true }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(
      page.getByRole('button', { name: 'Build', exact: true }),
    ).toBeHidden();
    await story.getByRole('button', { name: 'Hide story' }).click();
    await story
      .getByRole('button', { name: 'Show village green story' })
      .click();
    await expect(story.locator('.wb-primary')).toHaveCount(1);
    await story.getByRole('button', { name: 'Harvest 3 wheat' }).click();
    await story.getByRole('button', { name: 'Bring wheat to Bea' }).click();
    await story.getByRole('button', { name: 'Join Bea for supper' }).click();
    const sheet = page.getByRole('dialog');
    await expect(
      sheet.getByRole('button', { name: 'Open community kitchen' }),
    ).toBeVisible();
    await expect(
      sheet.getByRole('button', { name: 'Open lantern garden' }),
    ).toBeVisible();
    await sheet.getByRole('button', { name: 'Open ' + chapter.venue }).click();
    const place = page.getByRole('button', {
      name: new RegExp('^' + chapter.venue + ' in Riverbend$', 'i'),
    });
    await expect(place).toBeVisible();
    await story.getByRole('button', { name: chapter.start }).click();
    await sheet.getByRole('button', { name: chapter.first }).click();
    await story.getByRole('button', { name: chapter.second }).click();
    const invitation = page.getByRole('complementary', {
      name: 'Next village story',
    });
    await expect(invitation).toContainText('The blossom count');
    await expect(invitation).toContainText(chapter.ending);
    await page.reload();
    await invitation
      .getByRole('button', {
        name: new RegExp('Visit the ' + chapter.venue + ' again', 'i'),
      })
      .click();
    await sheet.getByText('Memories from Riverbend (2)').click();
    await expect(sheet.getByText(new RegExp(chapter.ending))).toBeVisible();
    await expect(
      sheet.getByRole('button', {
        name: /^Open (community kitchen|lantern garden)$/i,
      }),
    ).toHaveCount(0);
    await expect(
      sheet.getByRole('button', { name: chapter.first }),
    ).toHaveCount(0);
    if (chapter.venue === 'community kitchen') {
      await sheet.getByRole('button', { name: 'Visit the bakery' }).click();
      await expect(
        sheet.getByRole('button', { name: 'Make bread' }),
      ).toBeEnabled();
    } else {
      await sheet
        .getByRole('button', { name: 'Follow a scent with Mochi' })
        .click();
      const hunt = page.getByRole('complementary', { name: 'Mochi’s trail' });
      await expect(hunt).toContainText('Mochi’s trail');
      await hunt.getByRole('button', { name: /stop|leave|cancel/i }).click();
    }
    if (await sheet.isVisible())
      await sheet.getByRole('button', { name: 'Close panel' }).click();
    await invitation
      .getByRole('button', { name: 'Read Ravi’s invitation' })
      .click();
    await expect(sheet).toContainText('You have');
    await sheet
      .getByRole('button', { name: 'Open Clover Meadow · 270 coins' })
      .click();
    await expect(story).toContainText('The blossom count');
    await expect(story).toContainText('Basket ready');
    await story.getByRole('button', { name: 'Bring 2 apples to Ravi' }).click();
    await expect(
      story.getByRole('button', { name: 'Count the pips with Ravi' }),
    ).toBeEnabled();
  });
}

test('valley neighbors meet Maya at their own sites and remember the kite meadow', async ({
  page,
}) => {
  const { applyAction, createTown, districtName } =
    await import('../../lib/town/simulation');
  const expanded = applyAction(
    { ...createTown(1), coins: 500 },
    { type: 'expand' },
    2,
  ).town;
  await page.addInitScript((save) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', save);
  }, JSON.stringify(expanded));
  await page.goto('/town');
  const story = page.getByRole('complementary', {
    name: 'Village green story',
  });
  const sheet = page.getByRole('dialog');
  await expect(story).toContainText('The blossom count');
  await expect(page.getByRole('button', { name: /Meet Kit/ })).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Meet Ravi · The blossom count' })
    .click();
  await expect(sheet).toContainText('The blossom count');
  await sheet.getByRole('button', { name: 'Bring 2 apples to Ravi' }).click();
  await story.getByRole('button', { name: 'Count the pips with Ravi' }).click();
  await sheet.getByRole('button', { name: 'Open kite meadow' }).click();
  await page
    .getByRole('button', { name: 'Meet Ravi · Weave the windbreak' })
    .click();
  await expect(
    story.getByRole('button', { name: 'Launch the swallow kite' }),
  ).toBeEnabled();
  const afterRavi = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('willowbrook-town-v1')!),
  );
  expect(afterRavi.districts[1].commons.memories).toEqual([false, true]);
  expect(afterRavi.orders[1].id).toBe('1-0');
  await page
    .getByRole('button', { name: 'Meet Kit · Launch the swallow kite' })
    .click();
  const invitation = page.getByRole('complementary', {
    name: 'Next village story',
  });
  await expect(invitation).toContainText('Bea’s supper');
  await page.reload();
  const meadow = page.getByRole('button', {
    name: 'Kite meadow in ' + districtName(1),
  });
  await expect(meadow).toHaveAccessibleDescription('Welcomes Kit and Ravi');
  const landmark = meadow.locator('.wb-commons-landmark');
  await expect(landmark).toHaveAttribute('src', '/town/life/kite-meadow.webp');
  await expect
    .poll(() =>
      landmark.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(288);
  await invitation
    .getByRole('button', { name: 'Visit the kite meadow again' })
    .click();
  await sheet.getByText('Memories from ' + districtName(1) + ' (2)').click();
  await expect(sheet.getByText(/You brought home 2 cheeses/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Close panel' }).click();
  await invitation
    .getByRole('button', { name: 'Continue in Riverbend' })
    .click();
  await expect(story.getByRole('heading')).toHaveText(
    'Give Riverbend a meeting place',
  );
});
