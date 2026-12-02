import type { Town } from './simulation.ts';
import {
  DISTRICT_CHAPTERS,
  RIVERBEND,
  type GreenChapter,
} from './commons-chapters.ts';

export type CommonsKind = 'kitchen' | 'garden';
export type CommonsChoice = 0 | 1;

export interface CommonsPlace {
  kind: CommonsKind;
  visits: number;
  memories: [boolean, boolean];
  last: CommonsChoice | null;
  /** Existing expansion greens keep the original kitchen or lantern garden. */
  local?: true;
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

export type CommonsStage =
  | 'supper'
  | 'contribute'
  | 'invited'
  | 'choose'
  | 'open';

export function getCommons(
  town: Town,
  district = town.activeDistrict,
): { stage: CommonsStage; place: CommonsPlace | null; chapter: GreenChapter } {
  const land = town.districts[district];
  const saved = land.commons;
  const place = typeof saved === 'object' ? saved : null;
  const chapter =
    district === 0 || (place && !place.local)
      ? RIVERBEND
      : DISTRICT_CHAPTERS[land.terrain];
  if (saved === 'met') return { stage: 'choose', place: null, chapter };
  if (place) return { stage: 'open', place, chapter };
  // Only fulfilling slot zero replaces its original 0-0 order. This also
  // recognizes old towns that supplied the opening supper before greens existed.
  const stocked =
    district === 0
      ? /^0-[1-9]\d*$/.test(town.orders[0].id)
      : saved === 'stocked';
  return {
    stage: stocked ? 'invited' : district === 0 ? 'supper' : 'contribute',
    place: null,
    chapter,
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
    (place.local !== undefined && (place.local !== true || district === 0)) ||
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
  const { stage, place, chapter } = getCommons(town);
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
    const { good, amount } = chapter;
    if (town.inventory[good] < amount)
      return { message: `Bring ${amount} ${good} for ${chapter.host}.` };
    return save('stocked', chapter.invited, {
      ...town.inventory,
      [good]: town.inventory[good] - amount,
    });
  }
  if (action.type === 'joinCommons') {
    if (stage !== 'invited')
      return { message: 'There is no new invitation at this green.' };
    return save('met', chapter.decision);
  }
  if (action.type === 'openCommons') {
    if (stage !== 'choose' || !Object.hasOwn(chapter.venues, action.kind))
      return { message: 'Check what the neighbors need on this green.' };
    const venue = chapter.venues[action.kind];
    return save(
      {
        kind: action.kind,
        memories: [false, false],
        visits: 0,
        last: null,
        ...(district.id > 0 && { local: true as const }),
      },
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
  const venue = chapter.venues[place.kind];
  const visit = venue.choices[action.choice];
  const message = repeat ? visit.again : visit.memory;
  const completed = !repeat && memories.every(Boolean);
  const gift = completed && venue.gift;
  return save(
    { ...place, memories, visits: place.visits + 1, last: action.choice },
    completed
      ? `${message} ${venue.together}${gift ? ` The neighbors sent home ${gift.label}.` : ''}`
      : message,
    gift
      ? {
          ...town.inventory,
          [gift.good]: town.inventory[gift.good] + gift.amount,
        }
      : town.inventory,
  );
}
