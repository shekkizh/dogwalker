// Keep the recorded wording here so edited dialogue never plays a stale take.
const recordings: [resident: string, line: string, slug: string][] = [
  [
    'Bea',
    'We used to eat together on the green. Bring me three wheat and I’ll bake for everyone.',
    'the-morning-market',
  ],
  [
    'Kit',
    'The paper tears when the wind picks up. Wheat paste will hold these wing tips together.',
    'paste-for-a-swallowtail',
  ],
  [
    'Otis',
    'I’ve cut new grooves in the millstone. Could you bring the first grain to run through it?',
    'flour-for-the-mill',
  ],
  [
    'Nell',
    'A mouse has made a nest in my flag drawer. A trail of grain should lead her out to the shed.',
    'the-signal-cabin-mouse',
  ],
  [
    'Ravi',
    'I’m checking on a new queen. Dry stalks make a gentle smoke that keeps her bees settled.',
    'smoke-for-the-hive',
  ],
  [
    'Zuri',
    'A dab of wheat paste keeps the blue off my cloth. Will you help me print a sky full of stars?',
    'white-stars-on-indigo',
  ],
  [
    'Bram',
    'Can you spare a sheaf? Straw leaves a smoky feather mark on each pot as it cools.',
    'a-smoky-firing',
  ],
  [
    'Ravi',
    'My new apprentice is nervous around the hives. Bring apples and we can eat where she can watch the bees.',
    'orchard-picnic',
  ],
  [
    'Hazel',
    'My smallest pastry cutter leaves a star on every lid. I just need apples for the filling.',
    'sunday-apple-pie',
  ],
  [
    'Zuri',
    'My dye book promises yellow from apple bark. I want to try the peels before I take a branch.',
    'the-color-under-the-peel',
  ],
  [
    'Iona',
    'The orchard boat lost its landing sign. Bring bright apples for the basket on the new marker.',
    'the-orchard-landing',
  ],
  [
    'Kit',
    'Three children are untangling my kite lines. I promised them a picnic under the tree.',
    'the-kite-tree-picnic',
  ],
  [
    'Iona',
    'I’m tracing the old ferry line. Bring bread for the boatman and he’ll take us past the lost landing.',
    'bread-for-the-ferry',
  ],
  [
    'Marisol',
    'It takes four hands to stretch this seine. Bring bread and we can eat up here while the knots set.',
    'lunch-on-the-net-loft',
  ],
  [
    'Nell',
    'The night crew is arriving on the last train. I’d like to leave bread in their little red cabin.',
    'the-midnight-relief',
  ],
  [
    'Alma',
    'The band brought five trumpets and no breakfast. I can toast bread for them before rehearsal.',
    'a-room-for-the-band',
  ],
  [
    'Finn',
    'Nobody will sit down while the tune is playing. Bring bread we can pass along the row.',
    'the-breadboard-dance',
  ],
  [
    'Bram',
    'I’ve pinched six jug spouts six different ways. Milk shows a dribble better than water.',
    'the-pouring-test',
  ],
  [
    'Bea',
    'The first ferry is already unloading. Could you spare milk for the crew’s breakfast coffee?',
    'morning-coffee',
  ],
  [
    'Ravi',
    'The hives yielded a single jar of spring honey. With milk I can make a custard everyone can taste.',
    'honey-custard',
  ],
  [
    'Marisol',
    'The day boats brought home leeks and fish. I’ve a chowder waiting on one last pour of milk.',
    'chowder-for-the-quay',
  ],
  [
    'Finn',
    'The bass player packed crackers for the whole band. Can you bring something to put on them?',
    'the-rehearsal-break',
  ],
  [
    'Theo',
    'We’ve a long crossing against the current. A wedge of cheese keeps the crew going until we land.',
    'cheese-for-the-ferry',
  ],
  [
    'Nell',
    'I have six minutes between the up and down trains. Leave me a cheese wedge I can eat on my feet.',
    'between-the-bells',
  ],
  [
    'Iona',
    'We’re sounding the deep bend today. Cheese will keep in our hamper until the last line comes in.',
    'the-surveyors-hamper',
  ],
];

export function residentVoice(resident: string, line: string): string | null {
  // The commons chapter prints its dialogue inside typographic quotes.
  const spoken = line.replace(/^“(.*)”$/u, '$1');
  const recording = recordings.find(
    ([speaker, script]) => speaker === resident && script === spoken,
  );
  return recording
    ? `/town/voices/${resident.toLowerCase()}-${recording[2]}.mp3`
    : null;
}
