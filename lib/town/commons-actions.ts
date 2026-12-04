import type { Town } from './town-state.ts';
import {
  getCommons,
  type CommonsAction,
  type CommonsState,
} from './commons.ts';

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
