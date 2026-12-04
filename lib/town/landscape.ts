import { sprite } from './sprites.ts';

// Full map width and height, followed by the height of the 360px atlas thumbnail.
const terrainData = [
  ['riverbend', 1440, 960, 240],
  ['windmill-valley', 1672, 941, 203],
  ['coastal-harbor', 1752, 897, 185],
  ['heather-railway', 1672, 941, 203],
] as const;

export function terrainArt(terrain: number) {
  return (terrainData[terrain] ?? terrainData[0])[0];
}

export function terrainSprite(
  terrain: number,
  kind: 'map' | 'atlas' = 'map',
  retry = 0,
) {
  const [name, width, height, thumbHeight] =
    terrainData[terrain] ?? terrainData[0];
  const image =
    kind === 'atlas'
      ? sprite('atlas/' + name, 1, 360, thumbHeight)
      : sprite(name, 1, width, height);
  return retry ? { ...image, src: image.src + '?retry=' + retry } : image;
}
