import type { Point } from './paths.ts';

// Each person lives in one settlement. Later districts keep their chapter cast.
const households = [
  { name: 'Etta', trade: 'Basket maker', point: [36.94, 63.85] },
  { name: 'Cora', trade: 'Shepherd', point: [49.34, 40.28] },
  { name: 'Davy', trade: 'Crab fisher', point: [53.8, 58.3] },
  { name: 'Pip', trade: 'Railway porter', point: [50.14, 56.05] },
  { name: 'Fenn', trade: 'Lock keeper', point: [34.93, 51.88] },
  { name: 'Mabel', trade: 'Orchard grafter', point: [48.62, 66.21] },
  { name: 'Saffron', trade: 'Sail stitcher', point: [53.8, 58.3] },
  { name: 'Hal', trade: 'Lamp tender', point: [53.13, 53.46] },
] as const satisfies readonly { name: string; trade: string; point: Point }[];

export type DistrictNeighbor = (typeof households)[number];

export function districtNeighbor(id: number): DistrictNeighbor | undefined {
  return households[id];
}
