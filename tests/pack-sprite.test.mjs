import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { packSprite } from '../scripts/pack-sprite.mjs';

await test('the sprite packer preserves cel order and transparency and protects a working strip on failure', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'willowbrook-cels-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const red = join(root, 'red.png');
  const blue = join(root, 'blue.png');
  const output = join(root, 'packed.webp');
  await sharp(Buffer.from([200, 17, 89, 77, 0, 0, 0, 0]), {
    raw: { width: 2, height: 1, channels: 4 },
  })
    .png()
    .toFile(red);
  await sharp(Buffer.from([0, 0, 0, 0, 0, 0, 220, 255]), {
    raw: { width: 2, height: 1, channels: 4 },
  })
    .png()
    .toFile(blue);
  assert.deepEqual(await packSprite(output, [red, blue]), {
    frames: 2,
    frameWidth: 2,
    frameHeight: 1,
  });
  const before = await readFile(output);
  const { data, info } = await sharp(before)
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [4, 1]);
  assert.deepEqual(
    [...data],
    [200, 17, 89, 77, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 220, 255],
  );
  await assert.rejects(packSprite(output, [red, output]), /same dimensions/);
  assert.deepEqual(await readFile(output), before);
});
