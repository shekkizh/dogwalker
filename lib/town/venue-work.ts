export type VenueActivity =
  | 'bread'
  | 'apples'
  | 'gathering'
  | 'trail'
  | 'neighbors'
  | 'outing';

interface VenueWork {
  title: string;
  detail: string;
  action: Exclude<VenueActivity, 'outing'>;
  label: string;
}

export const VENUE_WORK = {
  supper: {
    title: 'Bread for the supper table',
    detail:
      'Otis has left his bread stamp with Bea. Take wheat to the bakery, start a batch, then collect the loaves for your basket.',
    action: 'bread',
    label: 'Visit the bakery',
  },
  lanterns: {
    title: 'Out past the last lantern',
    detail:
      'Hazel leaves a light by the gate. Take Mochi out from the garden, read the scent he catches and choose which path to follow.',
    action: 'trail',
    label: 'Follow a scent with Mochi',
  },
  dyeHouse: {
    title: 'Cloth for the next gathering',
    detail:
      'Zuri saves a length of river-print linen for each new stall. See what the green needs before the neighbors can gather.',
    action: 'gathering',
    label: 'Prepare a gathering',
  },
  landing: {
    title: 'Along the waterline',
    detail:
      'Mochi sniffs the towrope while Iona reads the gauge. Take his lead and choose where to look along the river.',
    action: 'trail',
    label: 'Follow Mochi from the landing',
  },
  hives: {
    title: 'The orchard round',
    detail:
      'Ravi looks after the hives while Maya checks the fruit. Visit the apple trees to see what’s ripe for the neighbors.',
    action: 'apples',
    label: 'Visit the orchard',
  },
  kites: {
    title: 'At the meadow gate',
    detail:
      'Kit is winding up the kite lines. Mochi has his nose in the grass. Read his clue and pick a path out of the meadow.',
    action: 'trail',
    label: 'Follow Mochi across the meadow',
  },
  kiln: {
    title: 'Market day at the kiln',
    detail:
      'Bram stacks his new cups by the kiln door. Prepare a gathering on the green so the neighbors can set out their work.',
    action: 'gathering',
    label: 'Prepare a gathering',
  },
  loft: {
    title: 'Calls from the quay',
    detail:
      'Neighbors leave their requests with the sailmakers before the boats go out. Read one and see what you can bring.',
    action: 'neighbors',
    label: 'Read a neighbor’s request',
  },
  teaRoom: {
    title: 'The platform bread basket',
    detail:
      'Nell packs bread for the night shift. Check the bakery for a finished batch or put wheat in the oven for the next train.',
    action: 'bread',
    label: 'Visit the bakery',
  },
  bandstand: {
    title: 'An audience for the next tune',
    detail:
      'Finn tunes his fiddle between trains. Help prepare a gathering so the platform has an audience for his next set.',
    action: 'gathering',
    label: 'Prepare a gathering',
  },
} as const satisfies Record<string, VenueWork>;

export type VenueWorkId = keyof typeof VENUE_WORK;
