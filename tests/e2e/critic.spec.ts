import { expect, test, type Page } from '@playwright/test';

const benchmark = process.env.WILLOWBROOK_PERF === '1';
const referenceUrl = process.env.WILLOWBROOK_CRITIC_URL;
if (referenceUrl) test.use({ baseURL: referenceUrl });

test('an interrupted first map load can be retried using only the keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  let failTerrain = true;
  await page.route('**/town/riverbend.webp*', (route) =>
    failTerrain ? route.abort('failed') : route.continue(),
  );
  await page.goto('/');
  const retry = page.getByRole('button', { name: /retry|try again/i });
  await expect(retry).toBeVisible();
  for (let presses = 0; presses < 40; presses++) {
    if (await retry.evaluate((element) => element === document.activeElement))
      break;
    await page.keyboard.press('Tab');
  }
  await expect(retry).toBeFocused();
  failTerrain = false;
  await page.keyboard.press('Enter');
  await expect(retry).toBeHidden();
  await expect
    .poll(() =>
      page
        .locator('.wb-map-terrain')
        .evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await expect(
    page.getByRole('button', { name: /Wheat field, plot 1/ }),
  ).toBeEnabled();
});

test('a failed district image retains the old map and retries without another purchase', async ({
  page,
}) => {
  let allowTerrain = false;
  await page.route('**/town/windmill-valley.webp*', (route) =>
    allowTerrain ? route.continue() : route.abort('failed'),
  );
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Town tools' });
  const panel = page.getByRole('dialog');
  await nav.getByRole('button', { name: /Orders/ }).click();
  const picnic = panel
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) });
  await picnic.getByRole('button', { name: 'Deliver order' }).click();
  await expect(page.locator('.wb-wallet b').first()).toHaveText('284');
  await page.keyboard.press('Escape');
  await nav.getByRole('button', { name: 'Explore', exact: true }).click();
  await panel.getByRole('button', { name: /Claim district/ }).click();
  const retry = page.getByRole('button', { name: /retry|try again/i });
  await expect(retry).toBeVisible();
  await expect(page.locator('.wb-map-terrain')).toHaveAttribute(
    'src',
    /riverbend/,
  );
  await expect(page.locator('.wb-world-layer')).toHaveAttribute('inert', '');
  const wallet = page.locator('.wb-wallet b').first();
  await expect(wallet).toHaveText('14');
  allowTerrain = true;
  await retry.click();
  await expect(
    page.getByRole('region', { name: 'Clover Meadow interactive map' }),
  ).toBeVisible();
  await expect(retry).toBeHidden();
  await expect(wallet).toHaveText('14');
});

test.describe('constrained mobile production measurements', () => {
  // Timing gates run on the controlled release tester. Shared CI hosts run the functional tests.
  test.skip(
    !benchmark,
    'Set WILLOWBROOK_PERF=1 against a production server to run the timing budget.',
  );
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });

  test('the decoded town and real touch input stay within the release budgets', async ({
    page,
    context,
  }, info) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 100,
      downloadThroughput: 500000,
      uploadThroughput: 1250000,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      function checkReady() {
        const terrain =
          document.querySelector<HTMLImageElement>('.wb-map-terrain');
        const field = document.querySelector<HTMLImageElement>(
          '.wb-site .wb-site-sprite',
        );
        const settings =
          document.querySelector<HTMLButtonElement>('.wb-setting-btn');
        if (
          !terrain?.complete ||
          !terrain.naturalWidth ||
          !field?.complete ||
          !field.naturalWidth ||
          !settings ||
          settings.disabled ||
          !settings.getBoundingClientRect().width
        ) {
          requestAnimationFrame(checkReady);
          return;
        }
        void Promise.all([terrain.decode(), field.decode()]).then(() => {
          requestAnimationFrame(() => performance.mark('critic-town-ready'));
        });
      }
      requestAnimationFrame(checkReady);
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => performance.getEntriesByName('critic-town-ready').length > 0,
    );
    await page.waitForLoadState('networkidle');
    const load = await page.evaluate(() => {
      const assets = [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ] as PerformanceResourceTiming[];
      const local = assets.filter(
        (entry) => new URL(entry.name).origin === location.origin,
      );
      const bytes = (resources: PerformanceResourceTiming[]) =>
        resources.reduce((total, entry) => total + entry.encodedBodySize, 0);
      return {
        readyMs: Math.round(
          performance.getEntriesByName('critic-town-ready')[0].startTime,
        ),
        totalBytes: bytes(local),
        scriptBytes: bytes(
          local.filter((entry) => /\.js($|\?)/.test(entry.name)),
        ),
      };
    });
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    const samples = page.evaluate(
      () =>
        new Promise<number[][]>((resolve) => {
          const observed: number[][] = [];
          const plane = document.querySelector<HTMLElement>('.wb-map-plane')!;
          function sample(at: number) {
            observed.push([
              at,
              parseFloat(plane.style.getPropertyValue('--map-x')) || 0,
            ]);
            if (observed.length >= 120) resolve(observed);
            else requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        }),
    );
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 80, y: 455 }],
    });
    for (let step = 1; step <= 122; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: 80 + step * 1.65, y: 455 + step * 0.22 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    const frames = await samples;
    const deltas = frames
      .slice(1)
      .map(([time], index) => time - frames[index][0])
      .sort((a, b) => a - b);
    const metrics = {
      ...load,
      panPositions: new Set(frames.map(([, x]) => x)).size,
      medianMs: deltas[Math.floor(deltas.length * 0.5)],
      p95Ms: deltas[Math.floor(deltas.length * 0.95)],
      maxMs: Math.max(...deltas),
    };
    await info.attach('production-mobile-budget', {
      contentType: 'application/json',
      body: JSON.stringify(metrics),
    });
    expect(metrics.readyMs).toBeLessThanOrEqual(4500);
    expect(metrics.totalBytes).toBeLessThanOrEqual(1.5 * 1024 * 1024);
    expect(metrics.scriptBytes).toBeLessThanOrEqual(200 * 1024);
    expect(metrics.panPositions).toBeGreaterThan(55);
    expect(metrics.p95Ms).toBeLessThanOrEqual(34);
    expect(metrics.maxMs).toBeLessThanOrEqual(100);
  });
});

test('pausing the walk suspends GPU submissions and resuming restarts them', async ({
  page,
}) => {
  test.skip(
    !benchmark,
    'Controlled production GPU check, enabled with WILLOWBROOK_PERF=1.',
  );
  await page.goto('/walk');
  await page.getByRole('button', { name: 'Let’s go for a walk' }).click();
  await page.getByRole('button', { name: 'Pause walk' }).click();
  await expect(
    page.getByRole('button', { name: 'Keep walking' }),
  ).toBeVisible();
  function walkSnapshot(target: Page) {
    return target.evaluate(() => {
      const walk = (
        window as Window & {
          __game?: {
            age: number;
            sfx: { enabled: boolean };
            renderer: { info: { render: { frame: number } } };
          };
        }
      ).__game;
      if (!walk) throw new Error('The walking renderer did not initialize.');
      return {
        frames: walk.renderer.info.render.frame,
        age: walk.age,
        sound: walk.sfx.enabled,
      };
    });
  }
  // Allow the single frame that paints the pause state.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  const before = await walkSnapshot(page);
  expect(before.sound).toBe(false);
  await page.waitForTimeout(550);
  const after = await walkSnapshot(page);
  expect(after.frames).toBe(before.frames);
  expect(after.age).toBe(before.age);
  await page.getByRole('button', { name: 'Keep walking' }).click();
  await expect
    .poll(async () => (await walkSnapshot(page)).frames)
    .toBeGreaterThan(after.frames);
  expect((await walkSnapshot(page)).sound).toBe(true);
});
