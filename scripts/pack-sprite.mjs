import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/** Keep the authored registration. Transparent margins count as part of the cel. */
export async function packSprite(output, frames) {
  if (!output || !frames.length || extname(output).toLowerCase() !== '.webp')
    throw new Error(
      'Usage: npm run sprite:pack -- output.webp frame-1.png [frame-2.png ...]',
    );
  const cells = await Promise.all(frames.map((file) => sharp(file).metadata()));
  const { width, height } = cells[0];
  if (
    !width ||
    !height ||
    cells.some(
      (cell) =>
        cell.width !== width || cell.height !== height || (cell.pages ?? 1) > 1,
    )
  )
    throw new Error(
      'Each input must be one still frame of the same dimensions.',
    );
  const image = sharp(frames, { join: { across: frames.length } });
  const bytes = await image.webp({ lossless: true }).toBuffer();
  const target = resolve(output);
  await mkdir(dirname(target), { recursive: true });
  const temporary = target + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
  return { frames: frames.length, frameWidth: width, frameHeight: height };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const [output, ...frames] = process.argv.slice(2);
  try {
    const packed = await packSprite(output, frames);
    console.log(output, JSON.stringify(packed));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
