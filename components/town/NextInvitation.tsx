import { ArrowRight, ChevronDown, ChevronUp, Mail } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useMemo } from 'react';
import { getCommons } from '@/lib/town/commons';
import {
  DISTRICT_CHAPTERS,
  type GreenVenue,
} from '@/lib/town/commons-chapters';
import { terrainArt } from '@/lib/town/landscape';
import {
  canAfford,
  districtName,
  expansionCost,
  getOrders,
  type Order,
  type Town,
} from '@/lib/town/town-state';
import { TownSheet } from './TownSheet';
import './next-invitation.css';

const introductions = [
  'The last flood washed the river markers away. Iona has a roll of blank charts.',
  'Ravi and Kit are saving pips from the old apple trees before the orchard is replanted.',
  'The tide came in early. Marisol’s net crew is still waiting for breakfast up in the loft.',
  'Nell has heard a fiddler on the last train. There’s just time to catch his tune.',
];

function nextGreen(town: Town) {
  // Finish an open neighborhood before asking the player to spend on another.
  const open = town.districts.find(
    (d) =>
      d.id !== town.activeDistrict &&
      !(
        d.commons &&
        typeof d.commons === 'object' &&
        d.commons.memories.every(Boolean)
      ),
  );
  if (open) {
    const { chapter, stage, place } = getCommons(town, open.id);
    const venue = place && chapter.venues[place.kind];
    const guest = venue?.choices.find((_, index) => !place?.memories[index]);
    return {
      id: open.id,
      terrain: open.terrain,
      chapter,
      host: guest?.resident ?? chapter.host,
      owned: true,
      introduction: guest
        ? guest.detail
        : stage === 'choose'
          ? chapter.decision
          : stage === 'invited'
            ? chapter.invited
            : chapter.ask,
    };
  }
  const id = town.districts.length;
  const terrain = id % DISTRICT_CHAPTERS.length;
  // Each terrain has its own story. Once this one has been played, let Maya’s
  // personal outings take the lead instead of recommending a duplicate chapter.
  if (
    town.districts.some(
      (d) =>
        d.terrain === terrain &&
        d.commons &&
        typeof d.commons === 'object' &&
        d.commons.local,
    )
  )
    return null;
  return {
    id,
    terrain,
    chapter: DISTRICT_CHAPTERS[terrain],
    host: DISTRICT_CHAPTERS[terrain].host,
    owned: false,
    introduction: introductions[terrain],
  };
}

export default function NextInvitation({
  town,
  venue,
  busy,
  folded,
  reading,
  onRead,
  onClose,
  onFold,
  onRevisit,
  onTravel,
  onEarn,
  onJournal,
}: {
  town: Town;
  venue: GreenVenue;
  busy: boolean;
  folded: boolean;
  reading: boolean;
  onRead: () => void;
  onClose: () => void;
  onFold: (value: boolean) => void;
  onRevisit: () => void;
  onTravel: (id: number) => void;
  onEarn: (order: Order) => void;
  onJournal: () => void;
}) {
  const destination = useMemo(() => nextGreen(town), [town]);
  // A letter belongs to its village and destination. Another tab can change
  // either, or replace this guide altogether, while the letter is open.
  useEffect(
    () => () => onClose(),
    [onClose, town.generation, town.activeDistrict, destination?.id],
  );
  const place = destination && districtName(destination.id);
  const host = destination?.host ?? 'Maya';
  const title = destination?.chapter.occasion ?? 'Maya’s next outing';
  const cost = expansionCost(town);
  const orders = getOrders(town);
  const job =
    orders.find((order) => canAfford(town.inventory, order.needs)) ?? orders[0];
  function followStory() {
    if (!destination) onJournal();
    else if (destination.owned) onTravel(destination.id);
    else onRead();
  }
  return (
    <>
      <aside
        className={`wb-ticket ${folded ? 'green-folded' : 'green-story next-invitation'}`}
        aria-label="Next village story"
      >
        {folded ? (
          <button aria-expanded={false} onClick={() => onFold(false)}>
            <Mail size={15} />
            {title}
            <ChevronDown size={15} />
          </button>
        ) : (
          <div className="green-story-content">
            <div className="green-story-heading">
              <Image
                unoptimized
                width={42}
                height={42}
                alt=""
                src={venue.art}
              />
              <div>
                <small>
                  {districtName(town.activeDistrict)} · Both neighbors visited
                </small>
                <h2>{venue.name}</h2>
              </div>
              <button
                className="green-fold"
                aria-label="Hide invitation"
                aria-expanded={true}
                onClick={() => onFold(true)}
              >
                <ChevronUp size={16} />
              </button>
            </div>
            <p>
              {venue.together}
              {venue.gift && ` You brought home ${venue.gift.label}.`}
            </p>
            <small className="next-letter-title">
              <Mail size={13} aria-hidden="true" />
              {title}
              {place && ` · ${place}`}
            </small>
            <button
              className="wb-primary"
              onClick={followStory}
              disabled={busy}
            >
              {!destination
                ? 'Choose a journal outing'
                : destination.owned
                  ? `Continue in ${place}`
                  : `Read ${host}’s invitation`}{' '}
              <ArrowRight size={16} />
            </button>
            <button
              className="green-revisit"
              onClick={onRevisit}
              disabled={busy}
            >
              Visit the {venue.name.toLowerCase()} again
            </button>
          </div>
        )}
      </aside>
      {reading && destination && (
        <TownSheet
          title={destination.chapter.occasion}
          context={`An invitation from ${host}`}
          icon={<Mail />}
          close={onClose}
        >
          <div className="village-letter">
            <Image
              alt=""
              width={480}
              height={162}
              unoptimized
              src={`/town/atlas/${terrainArt(destination.terrain)}.webp`}
            />
            <h3>{place}</h3>
            <p>{destination.introduction}</p>
            {!destination.owned && <p>{destination.chapter.ask}</p>}
            {!destination.owned && (
              <p className="letter-fare">
                Open this district for <strong>{cost} coins</strong>. You have{' '}
                {town.coins}.
              </p>
            )}
            {destination.owned || town.coins >= cost ? (
              <button
                className="wb-primary"
                disabled={busy}
                onClick={() => onTravel(destination.id)}
              >
                {destination.owned
                  ? `Visit ${place}`
                  : `Open ${place} · ${cost} coins`}{' '}
                <ArrowRight size={16} />
              </button>
            ) : (
              <div>
                <p>
                  Earn {cost - town.coins} more coins to travel. {job.resident}{' '}
                  offers {job.coins} for “{job.title}.”
                </p>
                <button
                  className="wb-primary"
                  disabled={busy}
                  onClick={() => onEarn(job)}
                >
                  Help {job.resident} <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </TownSheet>
      )}
    </>
  );
}
