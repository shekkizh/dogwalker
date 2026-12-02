import type { Basket, Good, Town } from './simulation.ts';

const CIVIC_PROJECTS: { title: string; description: string; needs: Basket }[] =
  [
    {
      title: 'Riverside market',
      description:
        'Fit out the waterside stalls so growers can sell their harvest.',
      needs: { wheat: 3, apples: 2 },
    },
    {
      title: 'Festival pavilion',
      description:
        'Give local musicians a summer stage and stock the picnic tables.',
      needs: { wheat: 4, bread: 2 },
    },
    {
      title: 'Town conservatory',
      description:
        'Raise a glasshouse where the gardeners can share their seedlings.',
      needs: { apples: 4, bread: 3 },
    },
    {
      title: 'Harvest fair',
      description: 'Bring the growers together for the district harvest fair.',
      needs: { wheat: 6, apples: 4 },
    },
    {
      title: 'Lantern parade',
      description: 'Help the bakers feed the families along the lantern walk.',
      needs: { bread: 4, milk: 2 },
    },
    {
      title: 'Winter garden',
      description:
        'Plant an all-season garden and prepare lunch for the volunteers.',
      needs: { apples: 4, cheese: 2 },
    },
  ];

export function getCivicProject(town: Town, districtId = town.activeDistrict) {
  const completed = town.districts[districtId].civicStage;
  const projectIndex = completed < 3 ? completed : 3 + ((completed - 3) % 3);
  const tier = Math.max(0, Math.floor((completed - 3) / 3));
  const definition = CIVIC_PROJECTS[projectIndex];
  const needs: Basket = {};
  for (const good of Object.keys(definition.needs) as Good[]) {
    needs[good] = (definition.needs[good] ?? 0) + tier;
  }
  return {
    title: definition.title,
    description: definition.description,
    needs,
    stage: completed + 1,
    level: Math.min(6, completed + 2),
    cost: 65 + 35 * completed,
    xp: 20 + completed * 2,
    harvestBonus: (completed + 1) * 2,
  };
}
