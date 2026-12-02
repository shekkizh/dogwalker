import { expect, type Page } from '@playwright/test';

export async function openTownTools(page: Page) {
  const toggle = page.getByRole('button', { name: 'Town tools', exact: true });
  const tools = page.getByRole('navigation', {
    name: 'Town tools',
    exact: true,
  });
  if ((await toggle.getAttribute('aria-expanded')) === 'false')
    await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(tools).toBeVisible();
  return tools;
}

export async function pinResidentOrder(page: Page, title: string) {
  const tools = await openTownTools(page);
  await tools
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: `Pin ${title}`, exact: true })
    .click();
  return page.getByRole('complementary', {
    name: 'Pinned resident order',
    exact: true,
  });
}
