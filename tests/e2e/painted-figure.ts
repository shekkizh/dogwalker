import type { Locator } from '@playwright/test';

/** Measure the painted silhouette, excluding the transparent margins of its square cel. */
export function paintedFigure(image: Locator, cel = 0, fromX = 0) {
  return image.evaluate(
    async (img: HTMLImageElement, { cel, fromX }) => {
      await img.decode();
      const size = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, size * cel, 0, size, size, 0, 0, size, size);
      const pixels = ctx.getImageData(0, 0, size, size).data;
      let top = size,
        bottom = 0;
      for (let y = 0; y < size; y++) {
        for (let x = Math.ceil(fromX * size); x < size; x++) {
          if (pixels[(y * size + x) * 4 + 3] < 110) continue;
          top = Math.min(top, y);
          bottom = y + 1;
          break;
        }
      }
      const box = img.getBoundingClientRect();
      return {
        height: ((bottom - top) * box.height) / size,
        feet: box.top + (bottom * box.height) / size,
      };
    },
    { cel, fromX },
  );
}
