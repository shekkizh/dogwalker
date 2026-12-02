import { expect, test } from '@playwright/test';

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
    await page.goto('/');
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
    await expect(story).toContainText('Chapter complete');
    await expect(story).toContainText(chapter.ending);
    await page.reload();
    await expect(story).toContainText(chapter.ending);
    await story
      .getByRole('button', {
        name: new RegExp('Visit the ' + chapter.venue + ' again', 'i'),
      })
      .click();
    await expect(sheet).toContainText(chapter.ending);
    await expect(
      sheet.getByRole('button', {
        name: /^Open (community kitchen|lantern garden)$/i,
      }),
    ).toHaveCount(0);
  });
}
