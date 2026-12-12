import { expect, test } from '@playwright/test';

test('a direction held during a harvest does not interrupt the job or queue a walk', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const field = page.getByRole('button', {
    name: /Wheat field, plot 1, Ready/,
  });
  const maya = page.locator('.wb-hero');
  await field.click();
  await expect(maya).toHaveAttribute('data-phase', 'walking');
  await page.getByRole('button', { name: /Walk Maya with WASD/ }).focus();
  await page.keyboard.down('a');
  await expect(page.locator('.wb-wallet b').first()).toHaveText('243');
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const fieldX = await maya.getAttribute('data-x');
  await page.waitForTimeout(460);
  await page.keyboard.up('a');
  expect(await maya.getAttribute('data-x')).toBe(fieldX);
});

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`holding a direction walks the map until release or a panel opens (${motion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/town');
    const ground = page.getByRole('button', { name: /Walk Maya with WASD/ });
    const maya = page.locator('.wb-hero');
    const x = async () => Number(await maya.getAttribute('data-x'));
    await expect(maya).toHaveAttribute('data-phase', 'idle');
    await ground.focus();
    const start = await x();
    await page.keyboard.down('d');
    await expect.poll(x).toBeGreaterThan(start + 7);
    const turn = await x();
    await page.keyboard.down('a');
    await expect.poll(x).toBeLessThan(turn - 4);
    await page.keyboard.up('a');
    await expect.poll(x).toBeGreaterThan(turn);
    await page.keyboard.up('d');
    await expect(maya).toHaveAttribute('data-phase', 'idle');
    const stopped = await x();
    await page.waitForTimeout(460);
    expect(await x()).toBe(stopped);

    await page.keyboard.down('d');
    await page.keyboard.press('2');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(maya).toHaveAttribute('data-phase', 'idle');
    const inPanel = await x();
    await page.keyboard.press('a');
    await page.keyboard.up('d');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(460);
    expect(await x()).toBe(inPanel);
    await expect(ground).toBeFocused();
  });
}
