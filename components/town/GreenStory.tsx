import { ArrowRight, ChevronDown, ChevronUp, Leaf } from 'lucide-react';
import type { ReactNode } from 'react';
import { type CommonsChoice, type getCommons } from '@/lib/town/commons';
import { ResidentPortrait } from './TownArt';

type Commons = ReturnType<typeof getCommons>;
const chapterLength = 6;

function story(
  commons: Commons,
  location: string,
  home: boolean,
  readyToContribute: boolean,
) {
  const { place, chapter } = commons;
  if (place) {
    const venue = chapter.venues[place.kind];
    if (place.last !== null) {
      if (place.memories.every(Boolean))
        return {
          done: chapterLength,
          title: `${location} is back together`,
          resident: venue.host,
          text: venue.together,
          action: `Visit the ${venue.name.toLowerCase()} again`,
        };
      const next: CommonsChoice = place.last === 0 ? 1 : 0;
      const guest = venue.choices[next];
      return {
        done: 5,
        title: venue.name,
        resident: guest.resident,
        text: guest.detail,
        action: guest.label,
        next,
      };
    }
    return {
      done: 4,
      title: `The ${venue.name.toLowerCase()} is open`,
      resident: venue.host,
      text: home
        ? place.kind === 'kitchen'
          ? 'Otis wants to bake. Alma could use a seat after her shift. Who gets the first invitation?'
          : 'Hazel is closing her market stall. Theo takes the last train. Who will you walk home?'
        : venue.welcome,
      action: venue.invitation,
    };
  }
  if (commons.stage === 'choose')
    return {
      done: 3,
      title: 'What stays on the green?',
      resident: chapter.host,
      text: home
        ? 'Keep the supper table set in a community kitchen, or plant a lantern garden to light the paths home.'
        : chapter.decision,
      action: 'Choose a meeting place',
    };
  if (commons.stage === 'invited')
    return {
      done: 2,
      title: home ? 'There’s a seat for Maya' : chapter.occasion,
      resident: chapter.host,
      text: home
        ? 'Bea has baked the bread. She’s saving you and Mochi a seat on the village green.'
        : chapter.invited,
      action: chapter.join,
    };
  return {
    done: readyToContribute ? 1 : 0,
    title: home ? `Give ${location} a meeting place` : chapter.occasion,
    resident: chapter.host,
    text: home
      ? readyToContribute
        ? 'Your wheat is ready. Bring it to Bea at the market so she can bake the supper bread.'
        : chapter.ask
      : chapter.ask,
    action: chapter.contribute,
  };
}

export function GreenStory({
  commons,
  location,
  home,
  readyToContribute,
  prepare,
  busy,
  onVisit,
  onNoticeboard,
  onMeet,
  folded,
  onFold,
}: {
  commons: Commons;
  location: string;
  home: boolean;
  readyToContribute: boolean;
  prepare?: ReactNode;
  busy: boolean;
  onVisit: () => void;
  onNoticeboard: () => void;
  onMeet: (choice: CommonsChoice) => void;
  folded: boolean;
  onFold: (value: boolean) => void;
}) {
  const chapter = story(commons, location, home, readyToContribute);
  const complete = chapter.done === chapterLength;
  const progress = complete
    ? 'Chapter complete'
    : `Step ${chapter.done + 1} of ${chapterLength}`;
  if (folded)
    return (
      <aside
        className="wb-ticket green-folded"
        aria-label="Village green story"
      >
        <button
          aria-label={`Show village green story. ${commons.chapter.occasion}. ${progress}.`}
          aria-expanded={false}
          onClick={() => onFold(false)}
        >
          <Leaf size={15} aria-hidden="true" />
          {home ? commons.chapter.occasion : location}
          <small>
            {complete ? '✓' : `${chapter.done + 1}/${chapterLength}`}
          </small>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </aside>
    );
  return (
    <aside className="wb-ticket green-story" aria-label="Village green story">
      <div className="green-story-content">
        <progress
          className="green-story-progress"
          aria-label={commons.chapter.occasion}
          value={chapter.done}
          max={chapterLength}
          aria-valuetext={progress}
        />
        <div className="green-story-heading">
          <ResidentPortrait resident={chapter.resident} />
          <div>
            <small>
              {chapter.resident} · {progress}
            </small>
            <h2>{chapter.title}</h2>
          </div>
          <button
            className="green-fold"
            aria-label="Hide story"
            aria-expanded={true}
            title="Hide story"
            onClick={() => onFold(true)}
          >
            <ChevronUp size={16} />
          </button>
        </div>
        <p>{chapter.text}</p>
        {complete && (
          <button
            className="wb-primary"
            onClick={onNoticeboard}
            disabled={busy}
          >
            Help a neighbor on the board <ArrowRight size={16} />
          </button>
        )}
        {prepare ?? (
          <button
            className={complete ? 'green-revisit' : 'wb-primary'}
            onClick={() =>
              chapter.next === undefined ? onVisit() : onMeet(chapter.next)
            }
            disabled={busy}
          >
            {chapter.action} <ArrowRight size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
