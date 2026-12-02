import type { HeroTarget } from './hero-jobs';
import { districtPaths, type Network, type Point } from './paths.ts';

type NamedSite = Exclude<HeroTarget, { plot: number }>;
// The first number identifies a junction in the people network. The optional
// coordinates trace the last few steps from the road to Maya's working stance.
type Approach = readonly [junction: number, ...steps: Point[]];
type DistrictSites = Readonly<Record<NamedSite, Approach>> & {
  plots: readonly [Approach, Approach, Approach, Approach, Approach, Approach];
};

const sites: readonly DistrictSites[] = [
  {
    // Riverbend. The middle lot approach turns around the east end of its split-rail fence.
    plots: [
      [1, [43.4, 52.8]],
      [25, [25.85, 49.75]],
      [77, [70.7, 52.8], [68.15, 52.5]],
      [37, [23.2, 71.2], [23.6, 69.8]],
      [52, [48.9, 78], [49.65, 76.15], [50.6, 74.65]],
      [63, [77.35, 72.35]],
    ],
    market: [4],
    civic: [20, [38.2, 36.5]],
    gathering: [59, [62.5, 71.9], [60.4, 70.8], [57.85, 69.7]],
    station: [86, [57.85, 39.5]],
    works: [71, [85.35, 58.75]],
  },
  {
    // Windmill Valley. The gathering approach skirts the west side of the booth.
    plots: [
      [19, [38.5, 48.52]],
      [18],
      [36, [69.7, 57.65]],
      [57, [32.2, 68.1]],
      [75],
      [51, [78.75, 76.45]],
    ],
    market: [30],
    civic: [7, [43.1, 28.1], [42.1, 26.7], [39.85, 26.25]],
    gathering: [33, [54.55, 66.7], [54.45, 71.4], [55.85, 74.3], [58.2, 75.3]],
    station: [23, [23.7, 44.9]],
    works: [68, [24.35, 74.8]],
  },
  {
    // Coastal Harbor. Approach the lower western plot through the gap above the hedge.
    plots: [
      [11, [49.3, 59.3]],
      [7],
      [18, [79.4, 58.75]],
      [40, [34.3, 74.05], [32.5, 75.1], [30.55, 76.15]],
      [68],
      [78, [73, 86.15], [75, 88.6], [77.45, 89.5]],
    ],
    market: [1],
    civic: [25, [39.5, 39.05]],
    gathering: [52, [61.75, 74.75]],
    station: [25, [34.9, 40.8], [32.5, 41.55]],
    works: [28, [65.65, 48.35]],
  },
  {
    // Heather Railway. The lower plots are approached from inside the stone wall.
    plots: [
      [69, [46.6, 54.1]],
      [6, [22.15, 55.4], [21.4, 54.15], [19.6, 54.05]],
      [36, [74.8, 53]],
      [62, [25.55, 79.55], [24.5, 81.65], [22.65, 82.55], [21.7, 83.3]],
      [68, [50.4, 82.2], [48.9, 82.15]],
      [65, [72.4, 80.55], [73.1, 82.25], [74.8, 82.7], [76.05, 83.05]],
    ],
    market: [0],
    civic: [29, [60, 44.8], [61.8, 41.5], [63, 38.9]],
    gathering: [40, [62.55, 66.95], [60.65, 67.65]],
    station: [16, [29.5, 38.2], [31.7, 37.5]],
    works: [38, [81.15, 54.9], [81.3, 50], [82.4, 45.4], [86.1, 42.8]],
  },
];

// Original, unmirrored foot positions. TownMap rotates plot assignments every
// six districts and mirrors the painted scene independently of that rotation.
export function heroSitePoint(
  terrain: number,
  districtId: number,
  target: HeroTarget,
): Point {
  const district = sites[terrain] ?? sites[0];
  const road = (districtPaths[terrain] ?? districtPaths[0]).people;
  const [junction, ...steps] =
    typeof target === 'string'
      ? district[target]
      : (district.plots[
          (target.plot + Math.floor(districtId / 6)) % district.plots.length
        ] ?? district.market);
  return steps[steps.length - 1] ?? road.points[junction];
}

// Maya uses these spurs to work at a plot or public building. Ambient walkers
// continue to use the district's shared public roads.
export const heroFootpaths: readonly Network[] = sites.map(
  (district, terrain) => {
    const road = districtPaths[terrain].people;
    const points = [...road.points];
    const lanes = [...road.lanes];
    for (const [junction, ...steps] of [
      ...district.plots,
      district.market,
      district.civic,
      district.gathering,
      district.station,
      district.works,
    ]) {
      if (steps.length) {
        const first = points.length;
        points.push(...steps);
        lanes.push([junction, ...steps.map((_, i) => first + i)]);
      }
    }
    return { ...road, points, lanes };
  },
);
