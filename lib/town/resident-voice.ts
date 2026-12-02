// These transcripts describe the bundled voice takes. An invitation can use
// the recorded line or supply its own wording until a new take is ready.
const recordings = {
  'the-morning-market': {
    resident: 'Bea',
    line: 'We used to eat together on the green. Bring me three wheat and I’ll bake for everyone.',
  },
  'paste-for-a-swallowtail': {
    resident: 'Kit',
    line: 'The paper tears when the wind picks up. Wheat paste will hold these wing tips together.',
  },
  'flour-for-the-mill': {
    resident: 'Otis',
    line: 'I’ve cut new grooves in the millstone. Could you bring the first grain to run through it?',
  },
  'the-signal-cabin-mouse': {
    resident: 'Nell',
    line: 'A mouse has made a nest in my flag drawer. A trail of grain should lead her out to the shed.',
  },
  'smoke-for-the-hive': {
    resident: 'Ravi',
    line: 'I’m checking on a new queen. Dry stalks make a gentle smoke that keeps her bees settled.',
  },
  'white-stars-on-indigo': {
    resident: 'Zuri',
    line: 'A dab of wheat paste keeps the blue off my cloth. Will you help me print a sky full of stars?',
  },
  'a-smoky-firing': {
    resident: 'Bram',
    line: 'Can you spare a sheaf? Straw leaves a smoky feather mark on each pot as it cools.',
  },
  'orchard-picnic': {
    resident: 'Ravi',
    line: 'My new apprentice is nervous around the hives. Bring apples and we can eat where she can watch the bees.',
  },
  'sunday-apple-pie': {
    resident: 'Hazel',
    line: 'My smallest pastry cutter leaves a star on every lid. I just need apples for the filling.',
  },
  'the-color-under-the-peel': {
    resident: 'Zuri',
    line: 'My dye book promises yellow from apple bark. I want to try the peels before I take a branch.',
  },
  'the-orchard-landing': {
    resident: 'Iona',
    line: 'The orchard boat lost its landing sign. Bring bright apples for the basket on the new marker.',
  },
  'the-kite-tree-picnic': {
    resident: 'Kit',
    line: 'Three children are untangling my kite lines. I promised them a picnic under the tree.',
  },
  'bread-for-the-ferry': {
    resident: 'Iona',
    line: 'I’m tracing the old ferry line. Bring bread for the boatman and he’ll take us past the lost landing.',
  },
  'lunch-on-the-net-loft': {
    resident: 'Marisol',
    line: 'It takes four hands to stretch this seine. Bring bread and we can eat up here while the knots set.',
  },
  'the-midnight-relief': {
    resident: 'Nell',
    line: 'The night crew is arriving on the last train. I’d like to leave bread in their little red cabin.',
  },
  'a-room-for-the-band': {
    resident: 'Alma',
    line: 'The band brought five trumpets and no breakfast. I can toast bread for them before rehearsal.',
  },
  'the-breadboard-dance': {
    resident: 'Finn',
    line: 'Nobody will sit down while the tune is playing. Bring bread we can pass along the row.',
  },
  'the-pouring-test': {
    resident: 'Bram',
    line: 'I’ve pinched six jug spouts six different ways. Milk shows a dribble better than water.',
  },
  'morning-coffee': {
    resident: 'Bea',
    line: 'The first ferry is already unloading. Could you spare milk for the crew’s breakfast coffee?',
  },
  'honey-custard': {
    resident: 'Ravi',
    line: 'The hives yielded a single jar of spring honey. With milk I can make a custard everyone can taste.',
  },
  'chowder-for-the-quay': {
    resident: 'Marisol',
    line: 'The day boats brought home leeks and fish. I’ve a chowder waiting on one last pour of milk.',
  },
  'the-rehearsal-break': {
    resident: 'Finn',
    line: 'The bass player packed crackers for the whole band. Can you bring something to put on them?',
  },
  'cheese-for-the-ferry': {
    resident: 'Theo',
    line: 'We’ve a long crossing against the current. A wedge of cheese keeps the crew going until we land.',
  },
  'between-the-bells': {
    resident: 'Nell',
    line: 'I have six minutes between the up and down trains. Leave me a cheese wedge I can eat on my feet.',
  },
  'the-surveyors-hamper': {
    resident: 'Iona',
    line: 'We’re sounding the deep bend today. Cheese will keep in our hamper until the last line comes in.',
  },
} as const;

export function recordedInvitation(slug: keyof typeof recordings) {
  return recordings[slug].line;
}

const takes = Object.entries(recordings);
export function residentVoice(resident: string, line: string): string | null {
  // The commons chapter prints its dialogue inside typographic quotes.
  const spoken = line.replace(/^“(.*)”$/u, '$1');
  const take = takes.find(
    ([, script]) => script.resident === resident && script.line === spoken,
  );
  return take ? `/town/voices/${resident.toLowerCase()}-${take[0]}.mp3` : null;
}
