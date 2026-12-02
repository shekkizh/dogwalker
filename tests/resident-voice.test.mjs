import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { RIVERBEND } from '../lib/town/commons-chapters.ts';
import {
  nextResidentRequest,
  SUPPER_REQUEST,
} from '../lib/town/resident-requests.ts';
import { residentVoice } from '../lib/town/resident-voice.ts';
import { createTown, GOODS } from '../lib/town/simulation.ts';

test('the opening request and each rotating invitation have their own public recording', () => {
  const district = createTown(1_700_000_000_000).districts[0];
  const stories = [SUPPER_REQUEST];
  for (const good of Object.keys(GOODS)) {
    const titles = new Set();
    // Hold the serial fixed so each slot advances the rotation by one offer.
    for (let slot = 0; ; slot++) {
      const story = nextResidentRequest(good, 1, slot, district, [], []);
      if (titles.has(story.title)) break;
      titles.add(story.title);
      stories.push(story);
    }
  }

  for (const { resident, title, invitation } of stories) {
    const path = residentVoice(resident, invitation);
    const slug = `${resident}-${title}`
      .toLowerCase()
      .replaceAll('’', '')
      .replaceAll(' ', '-');
    assert.equal(path, `/town/voices/${slug}.mp3`, title);
    const file = statSync(new URL(`../public${path}`, import.meta.url));
    assert.ok(file.isFile() && file.size > 0, path);
  }
});

test('a resident only voices their recorded lines', () => {
  assert.equal(residentVoice('Ravi', SUPPER_REQUEST.invitation), null);
  assert.equal(
    residentVoice(
      'Bea',
      SUPPER_REQUEST.invitation.replace('three wheat', 'four wheat'),
    ),
    null,
  );
  assert.equal(residentVoice('Bea', 'Good morning, Maya.'), null);
  assert.equal(residentVoice('June', ''), null);
});

test('Bea’s quoted opening invitation plays in the Riverbend chapter', () => {
  assert.equal(
    residentVoice(RIVERBEND.host, RIVERBEND.ask),
    '/town/voices/bea-the-morning-market.mp3',
  );
});
