import { expect, test } from '@playwright/test';

test('Maya’s walk uses registered poses, rests at the turn and honors reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const maya = page.locator('[data-actor="maya-walk"]');
  const strip = maya.locator('img');
  await expect
    .poll(() => strip.evaluate((image) => image.getAnimations().length))
    .toBe(1);

  // Inspect the rendered timeline at both sides of a planted step and the
  // midpoint dwell. Seeking removes wall-clock and refresh-rate dependence.
  const sample = await maya.evaluate((actor) => {
    const image = actor.querySelector('img')!;
    const animations = actor.getAnimations({ subtree: true });
    const track = image.getAnimations()[0];
    const width = image.parentElement!.getBoundingClientRect().width;
    const duration = Number(track.effect!.getTiming().duration);
    const poses = new Set<number>();
    for (const animation of animations) animation.pause();
    function seek(at: number) {
      for (const animation of animations) animation.currentTime = at * duration;
      return {
        frame: Math.abs(
          new DOMMatrixReadOnly(getComputedStyle(image).transform).m41 / width,
        ),
        position: new DOMMatrixReadOnly(getComputedStyle(actor).transform).m41,
      };
    }
    const start = seek(0.13).position;
    for (let t = 0.13; t < 0.18; t += 0.002)
      poses.add(Math.round(seek(t).frame));
    const moving = seek(0.2);
    const stop = seek(0.51);
    const rest = seek(0.55);
    return {
      frames: [...poses].sort((a, b) => a - b),
      travel: moving.position - start,
      stop,
      rest,
    };
  });
  expect(sample.frames).toEqual([0, 1, 2, 3, 4, 5]);
  expect(sample.travel).toBeGreaterThan(1);
  expect(sample.stop).toEqual(sample.rest);
  expect(sample.stop.frame).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() =>
      maya.evaluate((actor) => actor.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  await expect(strip).toBeVisible();
});
