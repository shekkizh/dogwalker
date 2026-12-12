import { expect, test } from '@playwright/test';
import { districtPaths } from '../../lib/town/paths';
import { applyAction, createTown } from '../../lib/town/simulation';
import { paintedFigure } from './painted-figure';

const names = [
  'riverbend',
  'windmill-valley',
  'coastal-harbor',
  'heather-railway',
];

for (const [species, relativeHeights] of [
  ['pheasant', [0.338]],
  ['sheep', [0.603, 0.445]],
] as const) {
  test(`${species} silhouettes stay in scale with Maya at the camera limits`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (species === 'sheep') {
      const now = Date.now();
      const town = applyAction(
        { ...createTown(now), coins: 1000 },
        { type: 'expand' },
        now,
      ).town;
      await page.addInitScript(
        (save) => localStorage.setItem('willowbrook-town-v1', save),
        JSON.stringify(town),
      );
    }
    for (const viewport of [
      { width: 568, height: 320 },
      { width: 2560, height: 1440 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/town');
      const animals = page.locator(`[data-actor="${species}"] img`);
      await expect(animals).toHaveCount(relativeHeights.length);
      for (const zoomed of [false, true]) {
        if (zoomed)
          await page
            .getByRole('button', { name: 'Zoom in', exact: true })
            .click();
        const maya = await paintedFigure(page.locator('.wb-hero-frame img'));
        for (const [index, expected] of relativeHeights.entries()) {
          const animal = await paintedFigure(animals.nth(index));
          expect(animal.height / maya.height).toBeCloseTo(expected, 2);
        }
      }
    }
  });
}

test('the first sighting changes across visits and repeated perch pairs get fresh flights', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    let seed = Number(sessionStorage.getItem('wildlife-test-seed') ?? 145);
    Math.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  });
  const bird = page.locator('[data-ground="fieldFlight"]');
  const opening = async () => {
    await expect(bird).toHaveAttribute('data-activity', 'traveling');
    return bird.evaluate((el) => {
      const animation = el.getAnimations()[0];
      return (animation.effect as KeyframeEffect).getKeyframes()[0].transform;
    });
  };
  await page.goto('/town');
  const first = await opening();
  await page.evaluate(() =>
    sessionStorage.setItem('wildlife-test-seed', '8128'),
  );
  await page.reload();
  expect(await opening()).not.toEqual(first);

  const observed = await bird.evaluate(async (el) => {
    const trips = [];
    const finishStage = async (traveling: boolean) => {
      const animation = el.getAnimations()[0];
      animation.finish();
      // Wait for the arrival/departure callback to install the next animation.
      while (
        !el.getAnimations()[0] ||
        el.getAnimations()[0] === animation ||
        (el.getAttribute('data-activity') === 'traveling') !== traveling
      )
        await new Promise(requestAnimationFrame);
    };
    for (let i = 0; i < 26; i++) {
      const move = el.getAnimations()[0].effect as KeyframeEffect;
      const points = move.getKeyframes().map((f) => f.transform);
      trips.push({
        start: points[0],
        end: points.at(-1),
        geometry: JSON.stringify(points),
        duration: Number(move.getTiming().duration),
      });
      await finishStage(false);
      await finishStage(true);
    }
    return trips;
  });
  // Four perches allow twelve ordered pairs. Sample long enough that at least
  // one pair repeats, then compare the actual compositor track each time.
  const pairs = new Set(observed.slice(1).map((t) => t.start + '/' + t.end));
  expect(pairs.size).toBeLessThan(observed.length - 1);
  expect(new Set(observed.map((t) => t.geometry)).size).toBe(observed.length);
  expect(new Set(observed.map((t) => t.duration)).size).toBe(observed.length);
  for (let i = 1; i < observed.length; i++)
    expect(observed[i].start).toEqual(observed[i - 1].end);
});

for (const [terrain, name] of names.entries()) {
  test(`${name} has an opening flight, wingbeats and a grounded rest on a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const now = Date.now();
    let town = { ...createTown(now), coins: 10000 };
    for (let i = 1; i <= terrain; i++)
      town = applyAction(town, { type: 'expand' }, now).town;
    await page.addInitScript(
      (save) => localStorage.setItem('willowbrook-town-v1', save),
      JSON.stringify(town),
    );
    await page.goto('/town');
    const plane = page.locator(`.wb-map-plane[data-landscape="${name}"]`);
    const low = plane.locator('[data-ground="fieldFlight"]');
    const high = plane.locator('[data-ground="sky"]');
    const species = terrain === 2 ? 'harbor-gull' : 'swallow';
    const landed = '/town/life/' + species + '-perch.webp';
    await expect(low).toHaveAttribute('data-activity', 'traveling');
    await expect(high).toHaveCount(1);
    await expect(low.locator('img')).toHaveAttribute(
      'src',
      '/town/life/' + species + '.webp',
    );
    const flight = await low.evaluate((bird) => {
      const route = bird.getAnimations()[0];
      const wing = bird.querySelector('img')!.getAnimations()[0];
      const frames = (wing.effect as KeyframeEffect).getKeyframes();
      const duration = Number(route.effect!.getTiming().duration);
      const high = bird.parentElement!.querySelector('[data-ground="sky"]')!;
      const skyDuration = Number(
        high.getAnimations()[0].effect!.getTiming().duration,
      );
      // Inspect the actual painted entrance at two nearby positions, before the
      // bird has had time to fly out of a narrow viewport.
      route.pause();
      const locate = (time: number) => {
        route.currentTime = time;
        const rect = bird
          .querySelector('.wb-film-window')!
          .getBoundingClientRect();
        return [rect.left + rect.width / 2, rect.top + rect.height / 2];
      };
      const first = locate(0);
      const later = locate(Math.min(400, duration));
      const top = document.elementFromPoint(first[0], first[1]);
      route.play();
      return {
        visible: !!top?.closest('.wb-map'),
        distance: Math.hypot(later[0] - first[0], later[1] - first[1]),
        wings: new Set(frames.map((frame) => frame.transform)).size,
        duration,
        skyDuration,
      };
    });
    expect(flight.visible).toBe(true);
    expect(flight.distance).toBeGreaterThan(5);
    expect(flight.wings).toBe(4);
    expect(flight.duration).not.toBe(flight.skyDuration);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(() =>
        low.evaluate((el) =>
          el
            .getAnimations({ subtree: true })
            .every((a) => a.playState === 'paused'),
        ),
      )
      .toBe(true);
    const hidden = await low.evaluate((el) => getComputedStyle(el).transform);
    await page.waitForTimeout(120);
    expect(await low.evaluate((el) => getComputedStyle(el).transform)).toBe(
      hidden,
    );
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(() => low.evaluate((el) => getComputedStyle(el).transform))
      .not.toBe(hidden);
    await low.evaluate(async (el, sheet) => {
      // Decode the same landing strip a real-time flight preloads, then finish
      // only this journey. The game's own arrival handler selects the pose.
      const landing = new Image();
      landing.src = sheet;
      await landing.decode();
      el.getAnimations()[0].finish();
    }, landed);
    await expect(low).toHaveAttribute('data-activity', 'working');
    await expect(low).toHaveAttribute('data-place', /perch/);
    await expect(low.locator('img')).toHaveAttribute('src', landed);
    await expect(low).toHaveAttribute('data-activity', 'traveling');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const bird of [low, high]) {
      await expect(bird).toHaveAttribute('data-activity', 'still');
      await expect(bird.locator('img')).toHaveAttribute('src', landed);
      const pose = await bird.evaluate((element) => {
        const map = element.parentElement!.getBoundingClientRect();
        const point = element.getBoundingClientRect();
        return {
          animations: element.getAnimations({ subtree: true }).length,
          x: ((point.left - map.left) * 100) / map.width,
          y: ((point.top - map.top) * 100) / map.height,
          perch: element.getAttribute('data-place'),
        };
      });
      expect(pose.animations).toBe(0);
      const network =
        bird === low
          ? districtPaths[terrain].fieldFlight
          : districtPaths[terrain].sky;
      const perched = Object.entries(network.stops).some(([node, place]) => {
        const [x, y] = network.points[Number(node)];
        const screenX = terrain === 3 ? 100 - x : x;
        return (
          place === pose.perch && Math.hypot(pose.x - screenX, pose.y - y) < 0.1
        );
      });
      expect(perched).toBe(true);
    }
  });
}

test('the swan family swims in open water and the pheasant walks and pecks along the grass verge', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/town');
  const swan = page.locator('[data-actor="swan"]');
  const pheasant = page.locator('[data-actor="pheasant"]');
  for (const [bird, file, expectedPoses, bounds] of [
    [swan, 'swan-family', 4, [83.8, 91.2, 24.4, 27.0]],
    [pheasant, 'pheasant', 2, [64.1, 74.4, 74.9, 77.1]],
  ] as const) {
    await expect(bird.locator('img')).toHaveAttribute(
      'src',
      '/town/life/' + file + '.webp',
    );
    await expect(bird.locator('.wb-film-window')).toBeInViewport();
    await expect(bird).toHaveAttribute('data-activity', 'traveling');
    const samples = await bird.evaluate((el) => {
      const route = el.getAnimations()[0];
      const sheet = el.querySelector('img')!;
      const animation = sheet.getAnimations()[0];
      const poses = (animation.effect as KeyframeEffect)
        .getKeyframes()
        .map((k) => k.transform);
      const map = el.parentElement!.getBoundingClientRect();
      const duration = Number(route.effect!.getTiming().duration);
      route.pause();
      const points = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
        route.currentTime = fraction * duration;
        const p = el.getBoundingClientRect();
        return [
          ((p.left - map.left) * 100) / map.width,
          ((p.top - map.top) * 100) / map.height,
        ];
      });
      route.finish();
      return { points, poses: new Set(poses).size, width: sheet.naturalWidth };
    });
    expect(samples.width).toBe(400);
    expect(samples.poses).toBe(expectedPoses);
    expect(
      Math.hypot(
        samples.points[0][0] - samples.points[4][0],
        samples.points[0][1] - samples.points[4][1],
      ),
    ).toBeGreaterThan(0.5);
    for (const [x, y] of samples.points) {
      expect(x).toBeGreaterThan(bounds[0]);
      expect(x).toBeLessThan(bounds[1]);
      expect(y).toBeGreaterThan(bounds[2]);
      expect(y).toBeLessThan(bounds[3]);
    }
    await expect(bird).toHaveAttribute('data-activity', 'working');
    const folded = await bird
      .locator('img')
      .evaluate((img) =>
        (img.getAnimations()[0].effect as KeyframeEffect)
          .getKeyframes()
          .map((x) => x.transform),
      );
    expect(new Set(folded).size).toBe(4);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const bird of [swan, pheasant]) {
    await expect(bird).toHaveAttribute('data-activity', 'still');
    expect(
      await bird.evaluate((el) => el.getAnimations({ subtree: true }).length),
    ).toBe(0);
  }
});
