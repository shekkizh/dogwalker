import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`the tea scene keeps its painted figures in proportion at ${viewport.width}px and when zoomed`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(new Date(2026, 5, 12, 19));
    await page.addInitScript(() => {
      localStorage.setItem('willowbrook-maya:0:0:0', JSON.stringify([40, 80]));
    });
    await page.goto('/');
    await expect(page.locator('.resident-tea-guest')).toBeAttached();
    const measure = () =>
      page.evaluate(async () => {
        async function painted(selector: string, cel = 0, fromX = 0) {
          const img = document.querySelector<HTMLImageElement>(selector)!;
          await img.decode();
          const size = img.naturalHeight;
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, size * cel, 0, size, size, 0, 0, size, size);
          const pixels = ctx.getImageData(0, 0, size, size).data;
          let top = size,
            bottom = 0;
          for (let y = 0; y < size; y++)
            for (let x = Math.ceil(fromX * size); x < size; x++) {
              if (pixels[(y * size + x) * 4 + 3] < 110) continue;
              top = Math.min(top, y);
              bottom = Math.max(bottom, y + 1);
              break;
            }
          const box = img.getBoundingClientRect();
          return {
            height: ((bottom - top) / size) * box.height,
            feet: box.top + (bottom / size) * box.height,
          };
        }
        const [standing, bending, mochi, alma, guest] = await Promise.all([
          painted('.wb-hero-frame img'),
          painted('.wb-hero-frame img', 2),
          // Only Mochi occupies the rightmost third of the upright idle cel.
          painted('.wb-hero-frame img', 0, 0.68),
          painted('.resident-at-work .resident-figure img'),
          painted('.resident-tea-guest'),
        ]);
        return { standing, bending, mochi, alma, guest };
      });

    let initialHeight = 0;
    for (const zoomed of [false, true]) {
      if (zoomed) {
        await page
          .getByRole('button', { name: 'Zoom in', exact: true })
          .click();
        await expect
          .poll(async () => (await measure()).alma.height)
          .toBeGreaterThan(initialHeight * 1.05);
      }
      const { standing, bending, mochi, alma, guest } = await measure();
      initialHeight = alma.height;
      expect(standing.height / alma.height).toBeGreaterThan(0.85);
      expect(standing.height / alma.height).toBeLessThan(1.1);
      expect(bending.height).toBeLessThan(0.94 * standing.height);
      expect(mochi.height / standing.height).toBeGreaterThan(0.23);
      expect(mochi.height / standing.height).toBeLessThan(0.36);
      expect(guest.height / alma.height).toBeGreaterThan(0.65);
      expect(guest.height / alma.height).toBeLessThan(0.94);
      for (const actor of [standing, bending, guest])
        expect(Math.abs(actor.feet - alma.feet)).toBeLessThan(
          0.04 * alma.height,
        );
    }
  });
}

test('Maya waits for direction, walks with six registered steps, then works at the actual plot', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const maya = page.locator('.wb-hero[data-actor="maya"]');
  await expect(maya).toHaveCount(1);
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const position = () =>
    maya.evaluate((actor) => [
      actor.getAttribute('data-x'),
      actor.getAttribute('data-y'),
    ]);
  const before = await position();
  await page.waitForTimeout(160);
  expect(await position()).toEqual(before);
  const restingFrames = await maya.locator('img').evaluate((sprite) => {
    const idle = sprite.getAnimations()[0];
    const effect = idle.effect as KeyframeEffect;
    return effect.getKeyframes().map((frame) => frame.transform);
  });
  expect(new Set(restingFrames).size).toBeGreaterThan(2);
  await page
    .getByRole('button', { name: /Wheat field, plot 1, Ready to collect/ })
    .click();
  await expect(maya).toHaveAttribute('data-phase', 'walking');
  const seen = await maya.evaluate((actor) => {
    const sprite = actor.querySelector('img')!;
    const stride = sprite.getAnimations()[0];
    const width = sprite.parentElement!.getBoundingClientRect().width;
    const duration = Number(stride.effect!.getTiming().duration);
    const frames = [];
    stride.pause();
    for (let i = 0; i < 6; i++) {
      stride.currentTime = (duration * (i + 0.1)) / 6;
      frames.push(
        Math.round(
          Math.abs(
            new DOMMatrixReadOnly(getComputedStyle(sprite).transform).m41,
          ) / width,
        ),
      );
    }
    stride.play();
    return frames;
  });
  expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  await expect(maya).toHaveAttribute('data-phase', 'working');
  await expect(maya).toHaveAttribute('data-activity', 'harvest');
  const harvestFilm = await maya.locator('img').evaluate((sprite) => {
    const animation = sprite.getAnimations()[0];
    const timing = animation.effect!.getTiming();
    const width = sprite.parentElement!.getBoundingClientRect().width;
    const frames = [];
    animation.pause();
    for (let i = 0; i < 4; i++) {
      animation.currentTime = (Number(timing.duration) * (i + 0.1)) / 4;
      frames.push(
        Math.round(
          Math.abs(
            new DOMMatrixReadOnly(getComputedStyle(sprite).transform).m41,
          ) / width,
        ),
      );
    }
    animation.play();
    return { frames, loops: timing.iterations };
  });
  expect(harvestFilm).toEqual({ frames: [0, 1, 2, 3], loops: 1 });
  expect(await position()).not.toEqual(before);
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const settled = await position();
  await page.waitForTimeout(160);
  expect(await position()).toEqual(settled);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(maya).toHaveAttribute('data-still', 'true');
  await expect
    .poll(() =>
      maya.evaluate((actor) => actor.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  await expect(maya.locator('img')).toBeVisible();
});

test('a hidden town pauses Maya mid-journey and resumes the same harvest exactly once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const maya = page.locator('.wb-hero[data-actor="maya"]');
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const harvests = () =>
    page.evaluate(() =>
      Number(JSON.parse(localStorage.getItem('willowbrook-town-v1')!).harvests),
    );
  const initial = await harvests();
  await page
    .getByRole('button', { name: /Wheat field, plot 1, Ready to collect/ })
    .click();
  await expect(maya).toHaveAttribute('data-phase', 'walking');
  const suspended = await maya.evaluate((actor) => {
    // Headless browsers can leave background tabs visible. Send the same
    // platform transition the map and player subscribe to in a real tab.
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    return [actor.getAttribute('data-x'), actor.getAttribute('data-y')];
  });
  await page.waitForTimeout(700);
  await expect(maya).toHaveAttribute('data-phase', 'walking');
  expect(
    await maya.evaluate((actor) => [
      actor.getAttribute('data-x'),
      actor.getAttribute('data-y'),
    ]),
  ).toEqual(suspended);
  expect(await harvests()).toBe(initial);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(harvests).toBe(initial + 1);
  await expect(maya).toHaveAttribute('data-phase', 'idle');
  const arrival = await maya.getAttribute('data-x');
  await page.reload();
  await expect(maya).toHaveAttribute('data-x', arrival!);
  expect(await harvests()).toBe(initial + 1);
});

test('a missing scent sprite keeps Maya visible and retries the correct artwork on the next lead', async ({
  page,
}) => {
  const strip = '**/town/life/maya-sniff.webp';
  await page.route(strip, (route) => route.abort('failed'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Maya’s field journal' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Follow a scent' })
    .click();
  const trail = page.getByRole('complementary', { name: 'Mochi’s trail' });
  const wrong = trail.getByRole('button', { name: 'Park bench' });
  const sniff = page.locator('.wb-hero[data-activity="sniff"] img');
  await wrong.click();
  await expect(sniff).toHaveAttribute('src', /maya-pause\.webp$/);
  await expect(wrong).toBeDisabled();

  await page.unroute(strip);
  await trail.getByRole('button', { name: 'Village green' }).click();
  await expect(sniff).toHaveAttribute('src', /maya-sniff\.webp$/);
  await expect(page.getByText(/tiny lost picnic bell/)).toBeVisible();
});
