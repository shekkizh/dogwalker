import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import {
  ambientCharacters,
  spawnDistrictCast,
} from '../lib/town/ambient-cast.ts';
import {
  crewCharacters,
  residentCharacter,
  spawnResident,
} from '../lib/town/characters.ts';
import { RIVERBEND, DISTRICT_CHAPTERS } from '../lib/town/commons-chapters.ts';
import { districtNeighbor, households } from '../lib/town/district-neighbors.ts';
import { mayaAndMochi } from '../lib/town/hero-character.ts';
import { buildingSprite, spawnPlot } from '../lib/town/scenery.ts';
import { defineCharacter, spawnCharacter } from '../lib/town/sprites.ts';
import { createPlot, createTown } from '../lib/town/town-state.ts';

async function checkSheet(sheet, frames) {
  assert.ok(sheet, 'Expected an authored sprite');
  assert.equal(sheet.frames, frames, sheet.src);
  const file = fileURLToPath(new URL('../public' + sheet.src, import.meta.url));
  const actual = await sharp(file).metadata();
  assert.equal(actual.format, 'webp', sheet.src);
  assert.deepEqual(
    [actual.width, actual.height],
    [sheet.frameWidth * frames, sheet.frameHeight],
    sheet.src,
  );
}

await test('two placements of a custom character share artwork and keep independent pose state', () => {
  const courier = defineCharacter('visiting-courier', {
    walk: crewCharacters.june.poses.walk,
    deliver: crewCharacters.june.poses.work,
  });
  const starting = { x: 12, frame: 0, pose: 'walk' };
  const west = spawnCharacter(courier, 'west:visitor', starting);
  const east = spawnCharacter(courier, 'east:visitor', { ...starting, x: 66 });
  assert.equal(west.definition, east.definition);
  assert.equal(west.definition.poses.walk, crewCharacters.june.poses.walk);
  assert.notEqual(west.key, east.key);
  west.x = 18;
  west.pose = 'deliver';
  west.frame = 2;
  assert.deepEqual([east.x, east.pose, east.frame], [66, 'walk', 0]);
  assert.deepEqual(starting, { x: 12, frame: 0, pose: 'walk' });
});

await test('the two swallows in a real district share one species and fly separate routes', () => {
  const scene = {
    terrain: 0,
    districtId: 0,
    works: 0,
    networkWork: null,
    gathering: false,
  };
  const cast = spawnDistrictCast(scene);
  const swallows = cast.filter(
    (actor) => actor.definition === ambientCharacters.swallow,
  );
  assert.equal(swallows.length, 2);
  const skyline = swallows.find((actor) => actor.ground === 'sky');
  const field = swallows.find((actor) => actor.ground === 'fieldFlight');
  assert.ok(skyline && field);
  assert.notEqual(skyline.key, field.key);
  assert.notEqual(skyline.network, field.network);
  assert.notDeepEqual(skyline.home, field.home);
  assert.notEqual(skyline.width, field.width);
  const festival = spawnDistrictCast({
    ...scene,
    gathering: true,
    bakeryDoor: [45, 60],
  });
  for (const bird of swallows) {
    const returning = festival.find((actor) => actor.key === bird.key);
    assert.equal(returning.definition, bird.definition);
    assert.equal(returning.network, bird.network);
  }
});

await test('named residents resolve to their authored portraits and figure sheets', async () => {
  for (const [index, household] of households.entries()) {
    const home = districtNeighbor(index);
    assert.ok(home);
    const person = spawnResident(household.name, 'market:visitor', {
      point: [41, 52],
    });
    assert.equal(person.definition, home.definition);
    assert.equal(person.definition.poses.figure, person.definition.poses.work);
    assert.notEqual(person.key, home.key);
    person.point[0] = 19;
    assert.deepEqual(home.point, household.point);
    assert.notEqual(home.point[0], person.point[0]);
    await checkSheet(person.definition.poses.portrait, 1);
    await checkSheet(person.definition.poses.work, 4);
  }
  for (const [name, person] of Object.entries(crewCharacters)) {
    assert.equal(residentCharacter(name.toUpperCase()), person);
    assert.equal(person.poses.figure, person.poses.walk);
    await checkSheet(person.poses.portrait, 1);
    await checkSheet(person.poses.walk, 4);
    await checkSheet(person.poses.work, 4);
  }
  const visitors = new Set();
  for (const chapter of [RIVERBEND, ...DISTRICT_CHAPTERS]) {
    visitors.add(chapter.host);
    for (const venue of Object.values(chapter.venues)) {
      visitors.add(venue.host);
      for (const visit of venue.choices) visitors.add(visit.resident);
    }
  }
  const workers = new Set(['alma', 'otis', 'hazel']);
  for (const name of visitors) {
    const id = name.toLowerCase();
    if (Object.hasOwn(crewCharacters, id)) continue;
    const person = residentCharacter(name);
    assert.equal(person?.id, id, name);
    assert.equal(
      person.poses.figure.src,
      '/town/life/resident-' + id + '.webp',
    );
    await checkSheet(person.poses.portrait, 1);
    await checkSheet(person.poses.figure, workers.has(id) ? 4 : 1);
  }
  const guest = spawnResident('Visiting Scholar', 'station:guest', {
    site: 'station',
  });
  assert.equal(residentCharacter('Visiting Scholar'), undefined);
  assert.deepEqual(guest.definition.poses, {});
  assert.equal(guest.definition.id, 'visiting scholar');
  assert.equal(guest.key, 'station:guest');
  assert.equal(guest.site, 'station');
});

await test('Maya and the ambient cast use the native cells in their shipped strips', async () => {
  assert.equal(residentCharacter('Maya'), mayaAndMochi);
  await checkSheet(mayaAndMochi.poses.portrait, 1);
  await checkSheet(mayaAndMochi.poses.walk, 6);
  for (const pose of [
    'rest',
    'harvest',
    'pick',
    'bake',
    'deliver',
    'build',
    'celebrate',
    'sniff',
    'milk',
    'churn',
  ])
    await checkSheet(mayaAndMochi.poses[pose], 4);
  for (const [id, actor] of Object.entries(ambientCharacters)) {
    const frames = id === 'train' ? 3 : id === 'sailboat' ? 1 : 4;
    await checkSheet(actor.poses.walk, frames);
    if (actor.poses.idle) await checkSheet(actor.poses.idle, 4);
  }
});

await test('each terrain supplies its five crop paintings and shared facilities at native resolution', async () => {
  const prefixes = ['', 'plots/valley/', 'plots/harbor/', 'plots/railway/'];
  for (const [terrain, prefix] of prefixes.entries()) {
    for (const crop of [
      'furrows',
      'seedlings',
      'field',
      'green-orchard',
      'orchard',
    ]) {
      const sheet = buildingSprite(crop, terrain);
      assert.equal(sheet.src, '/town/' + prefix + crop + '.webp');
      await checkSheet(sheet, 1);
    }
    for (const facility of ['clearing', 'bakery', 'dairy', 'creamery']) {
      const sheet = buildingSprite(facility, terrain);
      assert.equal(sheet, buildingSprite(facility, 0));
      await checkSheet(sheet, 1);
    }
  }
});

await test('sowing, sprouting and ripening change the art on the same plot', () => {
  const now = 100;
  const district = createTown(now).districts[0];
  const plot = createPlot('field', now, district);
  district.plots[0] = plot;
  const point = { x: 44, y: 50 };
  const sow = spawnPlot(district, 0, now, point);
  const sprouts = spawnPlot(district, 0, now + plot.cycleMs / 2, point);
  const ripe = spawnPlot(district, 0, plot.readyAt, point);
  for (const [placement, stage] of [
    [sow, 'furrows'],
    [sprouts, 'seedlings'],
    [ripe, 'field'],
  ]) {
    assert.equal(placement.definition, buildingSprite(stage, district.terrain));
    assert.equal(placement.key, sow.key);
    assert.equal(placement.point, point);
    assert.equal(placement.plot, plot);
  }
  assert.notEqual(spawnPlot(district, 1, now, point).key, sow.key);
  assert.notEqual(
    spawnPlot({ ...district, id: 1 }, 0, now, point).key,
    sow.key,
  );
});
