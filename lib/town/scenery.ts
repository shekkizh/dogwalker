import {
  currentCycleDuration,
  type District,
  type Plot,
} from './town-state.ts';
import { spawnAsset } from './sprites.ts';
import { buildingSprite, type PlotArtStage } from './scenery-art.ts';
export {
  buildingSprite,
  civicSprite,
  freightPlatform,
  gatheringSprites,
  serviceSprites,
} from './scenery-art.ts';

export function spawnPlot(
  district: District,
  index: number,
  now: number,
  point: { x: number; y: number },
) {
  const plot = district.plots[index];
  const stage = plotStage(plot, district, now);
  return spawnAsset(
    buildingSprite(stage, district.terrain),
    district.id + ':plot:' + index,
    { point, plot },
  );
}

function plotStage(
  plot: Plot | null,
  district: District,
  now: number,
): PlotArtStage {
  if (!plot) return 'clearing';
  const remaining = (plot.readyAt ?? 0) - now;
  if (remaining > 0 && plot.kind === 'field')
    return remaining > currentCycleDuration(plot, district) * 0.65
      ? 'furrows'
      : 'seedlings';
  if (remaining > 0 && plot.kind === 'orchard') return 'green-orchard';
  return plot.kind;
}
