import { expect, test } from '@playwright/test';

test('Maya uses six registered steps while traveling, stops at a destination and honors reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const maya = page.locator('[data-actor="maya-walk"]').first();
  await expect(maya).toHaveAttribute('data-activity', 'traveling');
  // Seek through this journey's real gait, independently of its randomly
  // chosen destination, speed and the display's refresh rate.
  const sample = await maya.evaluate((actor) => {
    const sprite = actor.querySelector('img')!;
    const animations = actor.getAnimations({ subtree: true });
    const route = actor
      .getAnimations()
      .find((a) =>
        (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform),
      )!;
    const width = sprite.parentElement!.getBoundingClientRect().width;
    const duration = Number(route.effect!.getTiming().duration);
    const poses = (
      sprite.getAnimations()[0].effect as KeyframeEffect
    ).getKeyframes();
    const seen = new Set<number>();
    for (const a of animations) a.pause();
    for (const pose of poses.slice(0, 6)) {
      sprite.getAnimations()[0].currentTime =
        duration * pose.computedOffset + 0.01;
      seen.add(
        Math.round(
          Math.abs(
            new DOMMatrixReadOnly(getComputedStyle(sprite).transform).m41,
          ) / width,
        ),
      );
    }
    function at(t: number) {
      route.currentTime = t * duration;
      const m = new DOMMatrixReadOnly(getComputedStyle(actor).transform);
      return [m.m41, m.m42];
    }
    const start = at(0),
      end = at(0.97);
    route.finish();
    return {
      poses: [...seen].sort((a, b) => a - b),
      distance: Math.hypot(end[0] - start[0], end[1] - start[1]),
    };
  });
  expect(sample.poses).toEqual([0, 1, 2, 3, 4, 5]);
  expect(sample.distance).toBeGreaterThan(1);
  await expect(maya).toHaveAttribute('data-activity', /working|waiting/);
  const resting = await maya.evaluate((e) => getComputedStyle(e).transform);
  await page.waitForTimeout(120);
  expect(await maya.evaluate((e) => getComputedStyle(e).transform)).toBe(
    resting,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(maya).toHaveAttribute('data-activity', 'still');
  await expect
    .poll(() => maya.evaluate((e) => e.getAnimations({ subtree: true }).length))
    .toBe(0);
  await expect(maya.locator('img')).toBeVisible();
});
