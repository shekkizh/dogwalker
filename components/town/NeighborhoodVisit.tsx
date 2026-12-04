import Image from 'next/image';
import { districtName } from '@/lib/town/town-state';
import type { DistrictNeighbor } from '@/lib/town/district-neighbors';
import { TownSheet } from './TownSheet';

// Heard in person, or read as a signed note on the local board.
const notes: Record<
  DistrictNeighbor['name'],
  { note: string; greeting: string }
> = {
  Etta: {
    note: 'I’m turning the last of the winter willow into a bread basket.',
    greeting:
      'Hold this end, Maya. Over, under, over … there. A whole loaf can ride in that without losing its crust. Mochi, I need that last twig!',
  },
  Cora: {
    note: 'Look for the red wool. I’m winding it before the lambs get to it.',
    greeting:
      'Mochi’s got the right idea, sitting still. One wag in the wrong place and I spend the afternoon untangling red wool from a bramble.',
  },
  Davy: {
    note: 'My pot washed in with something rattling around inside.',
    greeting:
      'Hear that clink? Somebody’s lost teaspoon! Third one this season. If the crabs start asking for cups, I’m taking the afternoon off.',
  },
  Pip: {
    note: 'I’ve a blue case on the platform with a very unusual label.',
    greeting:
      '“This way up, the cake is iced.” See? Best instructions on the whole railway. Give me a hand with this side and we’ll keep the roses on top.',
  },
  Fenn: {
    note: 'Listen by the towpath. The lock sings just before the gate gives.',
    greeting:
      'That high little whistle means the water’s level on both sides. Now the gate will turn with one hand. Try it, Maya. I’ll mind the windlass.',
  },
  Mabel: {
    note: 'There are two sorts of apple on one little tree. Come see the join.',
    greeting:
      'See the pale seam under the binding? That’s where the old tree took to the new twig. Next summer this branch will taste quite different from its sister.',
  },
  Saffron: {
    note: 'A scrap of storm sail makes a fine pocket if you catch the old seam.',
    greeting:
      'Pull here, across the stitches. Tight as a drum! The sea took the mast, but this bit of sail will keep a walker’s matches dry for years.',
  },
  Hal: {
    note: 'I’m cleaning the green pane of the guard’s lamp before dusk.',
    greeting:
      'Watch my sleeve in the glass, Maya. When you can count all three buttons, the driver can see the light around the bend.',
  },
};

export function NeighborhoodNotice({
  person,
  meet,
}: {
  person: DistrictNeighbor;
  meet: () => void;
}) {
  return (
    <div className="neighbor-notice">
      <Image
        alt=""
        unoptimized
        width={76}
        height={76}
        src={`/town/neighbors/${person.name.toLowerCase()}-portrait.webp`}
      />
      <div>
        <h3>
          {person.name} · {person.trade}
        </h3>
        <p>{notes[person.name].note}</p>
        <button className="wb-primary" onClick={meet}>
          Meet {person.name}
        </button>
      </div>
    </div>
  );
}

export function NeighborhoodVisit({
  person,
  district,
  close,
  visitGreen,
}: {
  person: DistrictNeighbor;
  district: number;
  close: () => void;
  visitGreen: () => void;
}) {
  return (
    <TownSheet
      title={person.name}
      context={`${districtName(district)} · ${person.trade}`}
      close={close}
    >
      <div className="neighbor-conversation">
        <span className="neighbor-working">
          <Image
            unoptimized
            width={512}
            height={128}
            alt={`${person.name} at work`}
            src={`/town/neighbors/${person.name.toLowerCase()}.webp`}
          />
        </span>
        <p>“{notes[person.name].greeting}”</p>
      </div>
      <button className="wb-primary" onClick={visitGreen}>
        Visit the village green
      </button>
    </TownSheet>
  );
}
