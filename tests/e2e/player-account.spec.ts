import { expect, test } from '@playwright/test';
import { createTown } from '../../lib/town/simulation';

// Exercise confirmation and recovery deterministically, even on hosts without Neon.
test('cloud restore previews both towns, leaves a recoverable copy and checks before replacing a backup', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const cloud = { ...createTown(1700000000000), coins: 640 };
  const player = { id: 'playtest-player', email: 'player@example.com' };
  let version = 1;
  let reads = 0;
  let writes = 0;
  const backup = () => ({ version, savedAt: '2026-12-02T10:00:00Z' });
  await page.route('**/api/player', async (route) => {
    const req = route.request();
    if (req.method() === 'GET')
      return route.fulfill({
        json: { available: true, player, backup: backup() },
      });
    const body = req.postDataJSON();
    expect(body.playerId).toBe(player.id);
    if (body.action === 'load') {
      reads++;
      return route.fulfill({ json: { town: cloud } });
    }
    expect(body.action).toBe('backup');
    expect(body.version).toBe(version);
    expect(body.town.coins).toBe(640);
    writes++;
    version++;
    return route.fulfill({ json: { backup: backup() } });
  });
  await page.goto('/town');
  await page.getByRole('button', { name: 'Town settings' }).click();
  const panel = page.getByRole('region', { name: 'Player account' });
  await expect(panel.getByText(player.email)).toBeVisible();
  await panel.getByRole('button', { name: 'Review cloud town' }).click();
  await expect(panel.getByText(/640 coins/)).toBeVisible();
  await expect(panel.getByText(/240 coins/)).toBeVisible();
  await panel.getByRole('button', { name: 'Cancel' }).click();
  await panel.getByRole('button', { name: 'Review cloud town' }).click();
  await panel.getByRole('button', { name: 'Restore cloud town' }).click();
  await expect(panel.getByText(/Cloud town restored/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Review previous town' }),
  ).toBeVisible();
  await panel.getByRole('button', { name: 'Back up this town' }).click();
  await panel.getByRole('button', { name: 'Cancel' }).click();
  expect(writes).toBe(0);
  await panel.getByRole('button', { name: 'Back up this town' }).click();
  await panel.getByRole('button', { name: 'Replace cloud backup' }).click();
  await expect(panel.getByText('Cloud backup saved.')).toBeVisible();
  expect(reads).toBe(2);
  expect(writes).toBe(1);
});

test('the phone account shortcut puts the signed-out form on screen and returns focus to the map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route('**/api/player', (route) =>
    route.fulfill({ json: { available: true, player: null } }),
  );
  await page.goto('/town');
  const entry = page.getByRole('button', {
    name: 'Player account',
    exact: true,
  });
  await expect(entry).toBeInViewport({ ratio: 1 });
  await entry.focus();
  await page.keyboard.press('Enter');
  const settings = page.getByRole('dialog', { name: 'Town settings' });
  const title = settings.getByRole('heading', {
    name: 'Player account',
    exact: true,
  });
  await expect(title).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(settings.getByLabel('Email', { exact: true })).toBeFocused();
  await expect(
    settings.getByRole('button', { name: 'Sign in', exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(entry).toBeFocused();
});
