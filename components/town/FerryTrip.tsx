'use client';

import { useEffect, useRef, useState } from 'react';
import { SpriteImage } from './SpriteImage';
import { ferrySprite, surveyLanding } from '@/lib/town/town-art-assets';
import type { LandingMark, MayaJournalState } from '@/lib/town/maya-journal';
import './ferry-trip.css';

const features = {
  ring: {
    label: 'Trace the mooring ring',
    title: 'The mooring ring',
    detail:
      'The iron is worn flat on the upstream side. Iona turns her chart around. “They tied up facing the current. That tells us which way the ferry came in.”',
    note: 'Approach from downstream. Look for the iron ring on the first piling.',
  },
  tide: {
    label: 'Read the tide marks',
    title: 'The tide marks',
    detail:
      'Green weed ends halfway up the lowest white stripe. Iona holds the boat against the post. “At high water the whole landing disappears. Let’s mark the safe hour.”',
    note: 'Land on a falling tide, when the first white stripe clears the water.',
  },
} satisfies Record<
  LandingMark,
  { label: string; title: string; detail: string; note: string }
>;

interface PassageProps {
  ferry: NonNullable<MayaJournalState['ferry']>;
  fromDelivery: boolean;
  busy: boolean;
  onChart: (mark: LandingMark) => void;
  onLeave: () => void;
}

export default function FerryTrip({
  assignment,
  onCrew,
  ...passage
}: PassageProps & { assignment: string | null; onCrew: () => void }) {
  if (assignment && passage.ferry === 'invited')
    return (
      <section className="ferry-trip" aria-live="polite">
        <h3>Maya is on shift</h3>
        <p>
          Finish “{assignment}” or call Maya back before boarding. Iona will
          keep her seat.
        </p>
        <button className="wb-primary" onClick={onCrew}>
          View crew shifts
        </button>
        <button className="ferry-later" onClick={passage.onLeave}>
          Sail another day
        </button>
      </section>
    );
  return (
    <Passage {...passage} fromDelivery={!assignment && passage.fromDelivery} />
  );
}

function Passage({
  ferry,
  fromDelivery,
  busy,
  onChart,
  onLeave,
}: PassageProps) {
  const [boarded, setBoarded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const mark = ferry === 'invited' ? null : ferry;
  const ashore = boarded || (!!mark && !fromDelivery);
  const feature = ashore && mark && features[mark];
  useEffect(() => {
    if (boarded) heading.current?.focus({ preventScroll: true });
  }, [boarded, mark]);
  return (
    <section className="ferry-trip">
      <div
        className={`ferry-water ${ashore ? 'ferry-arrived' : ''}`}
        aria-hidden="true"
      >
        <SpriteImage
          className="ferry-pier"
          width={150}
          height={150}
          sprite={surveyLanding}
          alt=""
        />
        <SpriteImage
          className="ferry-boat"
          width={84}
          height={84}
          sprite={ferrySprite}
          alt=""
        />
      </div>
      {feature ? (
        <div aria-live="polite">
          <h3 ref={heading} tabIndex={-1}>
            {feature.title}
          </h3>
          <p>{feature.detail}</p>
          <blockquote>
            <small>Maya’s chart</small>
            {feature.note}
          </blockquote>
          <button className="wb-primary" onClick={onLeave}>
            Return to shore
          </button>
        </div>
      ) : boarded ? (
        <div>
          <h3 ref={heading} tabIndex={-1}>
            Beyond the willow bend
          </h3>
          <p>
            The boat noses through the reeds. A striped post rises beside a
            timber landing. Iona steadies the chart while you lean over the
            gunwale.
          </p>
          <div className="ferry-choices">
            {(Object.keys(features) as LandingMark[]).map((key) => (
              <button
                type="button"
                key={key}
                disabled={busy}
                onClick={() => onChart(key)}
              >
                {features[key].label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <h3>{mark ? 'Back on the ferry' : 'A seat beside Iona'}</h3>
          {mark ? (
            <p>
              Iona unfolds your old chart. “Let’s take it round the bend again.
              You can point the landing out to the boatman this time.”
            </p>
          ) : (
            <p>
              The boatman breaks open a loaf. Iona slides her map case along the
              bench. “Come on, Maya. The old landing is just round the bend.”
              She slips a passage ticket inside your journal.
            </p>
          )}
          <button className="wb-primary" onClick={() => setBoarded(true)}>
            Board the ferry
          </button>
          <button className="ferry-later" onClick={onLeave}>
            Sail another day
          </button>
        </div>
      )}
    </section>
  );
}
