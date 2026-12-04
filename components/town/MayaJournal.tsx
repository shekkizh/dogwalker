'use client';

import { SpriteImage } from './SpriteImage';
import {
  ferrySprite,
  findSprite,
  surveyLanding,
  uiSprite,
} from '@/lib/town/town-art-assets';
import { buildingSprite, gatheringSprites } from '@/lib/town/scenery';
import type { Sprite } from '@/lib/town/sprites';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Check,
  Compass,
  Lamp,
  Leaf,
  PawPrint,
  Wheat,
} from 'lucide-react';
import { getMayaJournal } from '@/lib/town/journal-pages';
import { districtName, type Good, type Town } from '@/lib/town/town-state';
import {
  trailCollection,
  trailFindName,
  type TrailRecord,
} from '@/lib/town/mochi-trail';
import {
  KEEPSAKES,
  type JournalAction,
  type KeepsakeId,
  type MayaJournalStep,
  type OutingRoute,
} from '@/lib/town/maya-journal';
import './maya-journal.css';

const emblems = {
  wheat: Wheat,
  leaf: Leaf,
  bell: Bell,
  wheel: Award,
  lantern: Lamp,
  compass: Compass,
};
const artwork: Record<KeepsakeId, Sprite> = {
  wheat: buildingSprite('bakery', 0),
  leaf: buildingSprite('orchard', 0),
  bell: buildingSprite('dairy', 0),
  wheel: buildingSprite('creamery', 0),
  lantern: gatheringSprites.lanterns,
  compass: ferrySprite,
};
const destinations = {
  collect: 'Visit the producer',
  deliver: 'Open local orders',
  handoff: 'Bring a loaf to Bea',
  gather: 'Visit the village green',
  scent: 'Follow Mochi’s scent',
};
const collectionLabels: Record<Good, { collect: string; visit: string }> = {
  wheat: { collect: 'Harvest wheat', visit: 'Visit the wheat field' },
  apples: { collect: 'Pick apples', visit: 'Visit the orchard' },
  bread: { collect: 'Collect bread', visit: 'Visit the bakery' },
  milk: { collect: 'Collect milk', visit: 'Visit the dairy' },
  cheese: { collect: 'Collect cheese', visit: 'Visit the creamery' },
};
function actionLabel(
  step: MayaJournalStep,
  collectsNow: boolean,
  needsLoaf: boolean,
) {
  if (step.kind === 'collect' && step.good)
    return collectionLabels[step.good][collectsNow ? 'collect' : 'visit'];
  if (step.kind === 'handoff' && needsLoaf) return collectionLabels.bread.visit;
  return destinations[step.kind];
}
function Pin({ id }: { id: KeepsakeId }) {
  const Icon = emblems[id];
  return (
    <span className={`mj-pin mj-pin-${id}`} aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}
function RoutePreview({ outing }: { outing: OutingRoute }) {
  return (
    <ol className="mj-preview">
      {outing.steps.map((s, i) => (
        <li key={i}>
          {s.label}
          <small> · {districtName(s.district)}</small>
        </li>
      ))}
    </ol>
  );
}
interface Props {
  trailRecord: TrailRecord;
  trailRemaining: number;
  onHunt: () => void;
  town: Town;
  busy: boolean;
  collectsNow: boolean;
  needsLoaf: boolean;
  onAction: (action: JournalAction) => void;
  onStep: (step: MayaJournalStep) => void;
  onFerry: () => void;
}

function TrailPage({
  trailRecord,
  trailRemaining,
  onHunt,
  busy,
}: Pick<Props, 'trailRecord' | 'trailRemaining' | 'onHunt' | 'busy'>) {
  const latest = trailRecord.last;
  const collection = trailCollection(trailRecord);
  return (
    <section className="maya-journal-trail" aria-label="Mochi’s trail">
      <div>
        <PawPrint size={21} />
        <h3>Mochi’s trail</h3>
      </div>
      {latest && (
        <figure className="mj-latest-find">
          <SpriteImage
            width={74}
            height={74}
            alt=""
            sprite={findSprite(latest.kind)}
          />
          <figcaption>
            <small>Latest find · {districtName(latest.district)}</small>
            <strong>{trailFindName(latest.kind)}</strong>
            <span>
              {trailRecord.finds}{' '}
              {trailRecord.finds === 1 ? 'discovery' : 'discoveries'}
            </span>
          </figcaption>
        </figure>
      )}
      {collection.length > 1 && (
        <details className="mj-find-album">
          <summary>Collected finds ({collection.length})</summary>
          <ul>
            {collection.map(({ kind, district }) => (
              <li key={kind}>
                <SpriteImage
                  loading="lazy"
                  width={54}
                  height={54}
                  alt=""
                  sprite={findSprite(kind)}
                />
                <div>
                  <b>{trailFindName(kind)}</b>
                  <small>{districtName(district)}</small>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p>
        {trailRemaining
          ? `Finish ${trailRemaining} more town ${trailRemaining === 1 ? 'job' : 'jobs'} to pick up another scent.`
          : 'Mochi’s nose is twitching. Read the clue and choose where to look.'}
      </p>
      {!trailRemaining && (
        <button className="wb-primary" disabled={busy} onClick={onHunt}>
          Follow a scent <PawPrint size={15} />
        </button>
      )}
    </section>
  );
}

export function MayaJournal({
  town,
  trailRecord,
  trailRemaining,
  onHunt,
  busy,
  collectsNow,
  needsLoaf,
  onAction,
  onStep,
  onFerry,
}: Props) {
  const journal = useMemo(() => getMayaJournal(town), [town]);
  const [leaving, setLeaving] = useState('');
  const active = journal.active;
  const earned = journal.keepsakes.filter((k) => k.count > 0);
  const charted = journal.ferry && journal.ferry !== 'invited';
  const pages = journal.completed + (charted ? 1 : 0);
  const trailPage = (
    <TrailPage {...{ trailRecord, trailRemaining, onHunt, busy }} />
  );
  return (
    <div className="mj-journal">
      <header className="mj-heading">
        <SpriteImage sprite={uiSprite('maya')} alt="" width={62} height={62} />
        <div>
          <p>Maya’s field journal</p>
          <h3>{active ? active.outing.title : 'Where shall we go?'}</h3>
          <small>
            {pages} {pages === 1 ? 'page' : 'pages'} saved
            {journal.wearing
              ? ` · Wearing ${KEEPSAKES[journal.wearing].name.toLowerCase()}`
              : ''}
          </small>
        </div>
      </header>
      {trailRecord.last && !active && trailPage}
      {journal.ferry && (
        <section className="mj-card" aria-label="Iona’s ferry">
          <div className="mj-card-heading">
            <SpriteImage width={70} height={65} sprite={surveyLanding} alt="" />
            <div>
              <small>Iona’s ferry</small>
              <h4>The lost landing</h4>
            </div>
          </div>
          <p>
            {charted
              ? 'Iona tucked our chart into my journal.'
              : 'Iona has kept a seat for me on the boat.'}
          </p>
          <button className="mj-start" disabled={busy} onClick={onFerry}>
            {charted ? 'Read the landing chart' : 'Take Iona’s ferry'}{' '}
            <ArrowRight size={14} />
          </button>
        </section>
      )}
      {active ? (
        <section className="mj-current" aria-label="Current outing">
          <p className="mj-summary">{active.outing.summary}</p>
          <ol className="mj-tasks">
            {active.outing.steps.map((step, index) => {
              const done = index < active.stepIndex,
                current = index === active.stepIndex;
              return (
                <li
                  key={index}
                  className={current ? 'mj-step-now' : undefined}
                  aria-current={current ? 'step' : undefined}
                >
                  <span
                    className="mj-step-mark"
                    aria-label={done ? 'Complete' : `Step ${index + 1}`}
                  >
                    {done ? <Check size={15} /> : index + 1}
                  </span>
                  <div>
                    <strong>{step.label}</strong>
                    <small>{districtName(step.district)}</small>
                    {current && (
                      <>
                        <p>{step.detail}</p>
                        <button
                          type="button"
                          disabled={busy}
                          className="wb-primary mj-follow"
                          onClick={() => onStep(step)}
                        >
                          {actionLabel(step, collectsNow, needsLoaf)}{' '}
                          <ArrowRight size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {active.ready && (
            <div className="mj-finish">
              <BookOpen size={19} aria-hidden="true" />
              <blockquote>“{active.outing.ending}”</blockquote>
              <div className="mj-reward">
                <Pin id={active.outing.keepsake} />
                <span>
                  {KEEPSAKES[active.outing.keepsake].name}
                  <small>
                    {active.outing.coins} coins · {active.outing.xp} XP
                  </small>
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                className="wb-primary"
                onClick={() =>
                  onAction({ type: 'claimOuting', id: active.outing.id })
                }
              >
                Save journal page <Check size={15} />
              </button>
            </div>
          )}
          {!active.ready &&
            (leaving === active.outing.id ? (
              <div className="mj-leave-confirm">
                <p>Leaving clears the unfinished steps on this page.</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setLeaving('')}
                >
                  Keep the outing
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setLeaving('');
                    onAction({ type: 'abandonOuting', id: active.outing.id });
                  }}
                >
                  Leave outing
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                className="mj-secondary"
                onClick={() => setLeaving(active.outing.id)}
              >
                Leave this outing
              </button>
            ))}
        </section>
      ) : (
        <div className="mj-offers">
          {journal.offers.map((outing) => (
            <article key={outing.id} className="mj-card">
              <div className="mj-card-heading">
                <SpriteImage
                  width={78}
                  height={62}
                  className={
                    outing.keepsake === 'compass' ? 'mj-ferry-frame' : undefined
                  }
                  sprite={artwork[outing.keepsake]}
                  alt=""
                />
                <div>
                  <small>{districtName(outing.district)}</small>
                  <h4>{outing.title}</h4>
                </div>
              </div>
              <p>{outing.summary}</p>
              <RoutePreview outing={outing} />
              <div className="mj-offer-foot">
                <span title={KEEPSAKES[outing.keepsake].description}>
                  <Pin id={outing.keepsake} />
                  {KEEPSAKES[outing.keepsake].name}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Start ${outing.title}`}
                  className="mj-start"
                  onClick={() =>
                    onAction({ type: 'startOuting', id: outing.id })
                  }
                >
                  Start outing <ArrowRight size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {earned.length > 0 && (
        <section className="mj-keepsakes" aria-label="Earned keepsakes">
          <h4>Maya’s keepsakes</h4>
          {earned.map((k) => (
            <div key={k.id} className="mj-keepsake">
              <Pin id={k.id} />
              <div>
                <strong>{k.name}</strong>
                <small>
                  {k.count} {k.count === 1 ? 'outing' : 'outings'}
                </small>
                {k.pages.length < 2 ? (
                  <p>“{k.memory}”</p>
                ) : (
                  <details className="mj-archive">
                    <summary>Read {k.pages.length} different pages</summary>
                    {k.pages.map((page) => (
                      <div key={page.title}>
                        <b>{page.title}</b>
                        <p>“{page.quote}”</p>
                      </div>
                    ))}
                  </details>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                aria-pressed={journal.wearing === k.id}
                aria-label={
                  journal.wearing === k.id
                    ? `Put away ${k.name}`
                    : `Wear ${k.name}`
                }
                onClick={() =>
                  onAction({
                    type: 'wearKeepsake',
                    id: journal.wearing === k.id ? null : k.id,
                  })
                }
              >
                {journal.wearing === k.id ? 'Wearing' : 'Wear'}
              </button>
            </div>
          ))}
        </section>
      )}
      {(!trailRecord.last || active) && trailPage}
    </div>
  );
}
