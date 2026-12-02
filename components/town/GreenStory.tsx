import { ArrowRight, ChevronDown, ChevronUp, Leaf } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  COMMONS,
  type CommonsChoice,
  type getCommons,
} from '@/lib/town/commons';
import { ResidentPortrait } from './TownArt';

type Commons = ReturnType<typeof getCommons>;

function story(commons: Commons, location: string, home: boolean) {
  const { place } = commons;
  if (place) {
    const venue = COMMONS[place.kind];
    if (place.last !== null) {
      const encounter = venue.choices[place.last];
      const together = place.memories.every(Boolean);
      const next: CommonsChoice = place.last === 0 ? 1 : 0;
      return {
        title: together ? `${location} is back together` : encounter.label,
        resident: encounter.resident,
        text: together ? venue.together : encounter.memory,
        action: together
          ? `Visit the ${venue.name.toLowerCase()} again`
          : venue.choices[next].label,
        next: together ? undefined : next,
        complete: together,
      };
    }
    return {
      title: `The ${venue.name.toLowerCase()} is open`,
      resident: venue.host,
      text:
        place.kind === 'kitchen'
          ? 'The stove is warm. Who gets the first place at the table?'
          : 'The lanterns are lit. Who will you and Mochi walk home?',
      action:
        place.kind === 'kitchen'
          ? 'Invite a neighbor'
          : 'Choose a path to light',
    };
  }
  if (commons.stage === 'choose')
    return {
      title: 'What stays on the green?',
      resident: 'Bea',
      text: home
        ? 'Supper brought everyone back. Shall we make a kitchen for shared meals or a lantern garden for walks home?'
        : 'Our apple picnic could become a tradition. Shall we build a kitchen for shared meals or a garden for walks home?',
      action: 'Choose a meeting place',
    };
  if (commons.stage === 'invited')
    return {
      title: home ? 'There’s a seat for Maya' : 'There’s a picnic on the green',
      resident: 'Bea',
      text: home
        ? 'Bea has baked the bread. She’s saved you and Mochi a spot at the table.'
        : 'The neighbors have spread a blanket and sliced the apples. Come sit with them.',
      action: home ? 'Join Bea for supper' : 'Join the apple picnic',
    };
  return {
    title: `Give ${location} a meeting place`,
    resident: 'Bea',
    text:
      commons.stage === 'supper'
        ? '“We used to eat together on the green. Bring me three wheat and I’ll bake for everyone.”'
        : 'Bring two apples to share on the green. Then choose what the neighbors will make here.',
    action: 'Bring two apples to the green',
  };
}

export function GreenStory({
  commons,
  location,
  home,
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
  prepare?: ReactNode;
  busy: boolean;
  onVisit: () => void;
  onNoticeboard: () => void;
  onMeet: (choice: CommonsChoice) => void;
  folded: boolean;
  onFold: (value: boolean) => void;
}) {
  const chapter = story(commons, location, home);
  if (folded)
    return (
      <aside
        className="wb-ticket green-folded"
        aria-label="Village green story"
      >
        <button
          aria-label="Show village green story"
          aria-expanded={false}
          onClick={() => onFold(false)}
        >
          <Leaf size={15} /> Village green <ChevronDown size={15} />
        </button>
      </aside>
    );
  return (
    <aside className="wb-ticket green-story" aria-label="Village green story">
      <div className="green-story-content">
        <div className="green-story-heading">
          <ResidentPortrait resident={chapter.resident} />
          <div>
            <small>
              {chapter.complete
                ? 'Chapter complete'
                : chapter.resident + ' · Village green'}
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
        {chapter.complete && home && (
          <button
            className="wb-primary"
            onClick={onNoticeboard}
            disabled={busy}
          >
            Read the town notices <ArrowRight size={16} />
          </button>
        )}
        {prepare ?? (
          <button
            className={chapter.complete ? 'green-revisit' : 'wb-primary'}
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
