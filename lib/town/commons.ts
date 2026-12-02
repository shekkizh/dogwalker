import type { Town } from './simulation.ts';

export type CommonsKind = 'kitchen' | 'garden';
export type CommonsChoice = 0 | 1;

export interface CommonsPlace {
  kind: CommonsKind;
  visits: number;
  memories: [boolean, boolean];
  last: CommonsChoice | null;
}

// The basket waits on a new district's green until Maya joins the neighbors.
export type CommonsState = null | 'stocked' | 'met' | CommonsPlace;

export type CommonsAction =
  | { type: 'stockCommons'; district: number }
  | { type: 'joinCommons'; district: number }
  | { type: 'openCommons'; district: number; kind: CommonsKind }
  | {
      type: 'visitCommons';
      district: number;
      kind: CommonsKind;
      choice: CommonsChoice;
      visits: number;
    };

export const COMMONS_APPLES = 2;
export const COMMONS = {
  kitchen: {
    name: 'Community kitchen',
    host: 'Bea',
    description:
      'Open a kitchen with Bea. Cook with Otis or save a late supper for Alma.',
    art: '/town/life/community-kitchen.webp',
    together:
      'Otis leaves a stamped loaf for Alma after her shift. There’s always a place set for her now.',
    choices: [
      {
        label: 'Bake with Otis',
        resident: 'Otis',
        detail:
          'Otis brought his mother’s bread stamp. He wants to try it on a warm loaf.',
        memory:
          'Flour on his sleeves, Otis presses a little sun into the loaf. He cuts the first slice for Bea.',
        again:
          'Otis lets Maya stamp the bread this time. The two suns rise side by side in the oven.',
      },
      {
        label: 'Save Alma a seat',
        resident: 'Alma',
        detail:
          'Alma works through supper at the inn. Keep a bowl warm for her.',
        memory:
          'Alma unties her apron and sits down. For once, someone else brings her supper.',
        again:
          'Alma pulls her chair up beside Maya. She already knows where Bea keeps the spoons.',
      },
    ],
  },
  garden: {
    name: 'Lantern garden',
    host: 'June',
    description:
      'Plant a lantern garden with June. Light the way home from the station or the market.',
    art: '/town/life/lantern-garden.webp',
    together:
      'Hazel ties flowers to Theo’s station lantern. After the last train, they walk back to June’s garden together.',
    choices: [
      {
        label: 'Light the station path',
        resident: 'Theo',
        detail:
          'Theo gets off the last train. Take a light to the station with Mochi.',
        memory:
          'Theo steps off the last train and spots Maya’s light. Mochi leads him back to June’s garden.',
        again:
          'When the train slows, Theo is watching for the lantern. He keeps a biscuit in his coat for Mochi.',
      },
      {
        label: 'Light the market path',
        resident: 'Hazel',
        detail:
          'Hazel is folding her stall in the dark. Take a light to the market with Mochi.',
        memory:
          'Hazel follows the lanterns from her empty stall. She brings June the last flowers from her cart.',
        again:
          'Hazel waits by the shuttered stall with fresh flowers. Mochi knows the way back without a word.',
      },
    ],
  },
} as const;

export type CommonsStage =
  | 'supper'
  | 'contribute'
  | 'invited'
  | 'choose'
  | 'open';

export function getCommons(
  town: Town,
  district = town.activeDistrict,
): { stage: CommonsStage; place: CommonsPlace | null } {
  const saved = town.districts[district].commons;
  if (saved === 'met') return { stage: 'choose', place: null };
  if (saved && saved !== 'stocked') return { stage: 'open', place: saved };
  // Only fulfilling slot zero replaces its original 0-0 order. This also
  // recognizes old towns that supplied the opening supper before greens existed.
  const stocked =
    district === 0
      ? /^0-[1-9]\d*$/.test(town.orders[0].id)
      : saved === 'stocked';
  return {
    stage: stocked ? 'invited' : district === 0 ? 'supper' : 'contribute',
    place: null,
  };
}

export function validCommons(
  value: unknown,
  district: number,
): value is CommonsState {
  if (value === null || value === 'met') return true;
  if (value === 'stocked') return district !== 0;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  const place = value as Partial<CommonsPlace>;
  if (
    (place.kind !== 'kitchen' && place.kind !== 'garden') ||
    typeof place.visits !== 'number' ||
    !Number.isSafeInteger(place.visits) ||
    place.visits < 0 ||
    !Array.isArray(place.memories) ||
    place.memories.length !== 2 ||
    !place.memories.every((memory) => typeof memory === 'boolean')
  )
    return false;
  const remembered = place.memories.filter(Boolean).length;
  if (!place.visits) return place.last === null && remembered === 0;
  return (
    (place.last === 0 || place.last === 1) &&
    place.memories[place.last] &&
    remembered <= place.visits
  );
}

type CommonsChange = { message: string; patch?: Partial<Town> };

export function changeCommons(
  town: Town,
  action: CommonsAction,
): CommonsChange {
  const district = town.districts[action.district];
  if (!district || action.district !== town.activeDistrict)
    return { message: 'Visit this village green with Maya first.' };
  const { stage, place } = getCommons(town);
  function save(
    commons: CommonsState,
    message: string,
    inventory = town.inventory,
  ): CommonsChange {
    const districts = town.districts.slice();
    districts[district.id] = { ...district, commons };
    return { message, patch: { districts, inventory } };
  }

  if (action.type === 'stockCommons') {
    if (stage !== 'contribute')
      return {
        message: 'The green is already supplied or has a different request.',
      };
    if (town.inventory.apples < COMMONS_APPLES)
      return {
        message: 'Bring two apples from the orchard for the neighbors.',
      };
    return save(
      'stocked',
      'The apples are on the blanket. The neighbors saved Maya a seat at their picnic.',
      {
        ...town.inventory,
        apples: town.inventory.apples - COMMONS_APPLES,
      },
    );
  }
  if (action.type === 'joinCommons') {
    if (stage !== 'invited')
      return { message: 'There is no new invitation at this green.' };
    return save(
      'met',
      district.id === 0
        ? 'Bea sets down a warm loaf. As Maya takes her seat, the neighbors pull their chairs closer.'
        : 'Maya sits on the picnic blanket. The neighbors pass the apple slices while Mochi noses the basket.',
    );
  }
  if (action.type === 'openCommons') {
    if (stage !== 'choose' || !Object.hasOwn(COMMONS, action.kind))
      return { message: 'Check what the neighbors need on this green.' };
    const venue = COMMONS[action.kind];
    return save(
      { kind: action.kind, memories: [false, false], visits: 0, last: null },
      `${venue.host} opens the ${venue.name.toLowerCase()} with Maya. The neighbors can visit now.`,
    );
  }
  if (
    !place ||
    place.kind !== action.kind ||
    place.visits !== action.visits ||
    (action.choice !== 0 && action.choice !== 1)
  )
    return {
      message: 'The visit has changed. Choose who to meet at the green.',
    };
  const memories: [boolean, boolean] = [...place.memories];
  const repeat = memories[action.choice];
  memories[action.choice] = true;
  const venue = COMMONS[place.kind];
  const visit = venue.choices[action.choice];
  const message = repeat ? visit.again : visit.memory;
  return save(
    { ...place, memories, visits: place.visits + 1, last: action.choice },
    !repeat && memories.every(Boolean)
      ? `${message} ${venue.together}`
      : message,
  );
}
