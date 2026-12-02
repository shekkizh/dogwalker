import { recordedInvitation } from './resident-voice.ts';
import type { District, Good, Order } from './simulation.ts';

type MeetingSite = 'market' | 'station' | 'gathering' | 'civic' | 'works';
interface Neighbor {
  role: string;
  terrain: District['terrain'];
  site: MeetingSite;
  gift: Good;
  exchangeThanks: string;
}

const neighbors = {
  Bea: {
    role: 'Café owner',
    terrain: 0,
    site: 'market',
    gift: 'bread',
    exchangeThanks:
      'Take the one with the crooked crust. It’s where the butter settles.',
  },
  Otis: {
    role: 'Miller',
    terrain: 0,
    site: 'works',
    gift: 'bread',
    exchangeThanks:
      'The baker tests each milling with a little loaf. This one rose beautifully.',
  },
  Alma: {
    role: 'Innkeeper',
    terrain: 0,
    site: 'civic',
    gift: 'cheese',
    exchangeThanks: 'I cut a wedge for you before the lunch crowd got to it.',
  },
  Hazel: {
    role: 'Market baker',
    terrain: 0,
    site: 'market',
    gift: 'bread',
    exchangeThanks:
      'A loaf for the walk. I’ll wrap it or Mochi will carry it for you.',
  },
  Theo: {
    role: 'Ferry runner',
    terrain: 0,
    site: 'station',
    gift: 'apples',
    exchangeThanks:
      'The orchard boat paid me in apples. Put these in your coat pockets.',
  },
  Iona: {
    role: 'River cartographer',
    terrain: 0,
    site: 'station',
    gift: 'apples',
    exchangeThanks:
      'Take my spare apples. I drew the bend where I picked them on the wrapper.',
  },
  Ravi: {
    role: 'Beekeeper',
    terrain: 1,
    site: 'gathering',
    gift: 'bread',
    exchangeThanks:
      'Try this loaf with the honey crust. My bees did half the work.',
  },
  Nell: {
    role: 'Signal keeper',
    terrain: 3,
    site: 'station',
    gift: 'milk',
    exchangeThanks:
      'The milk train left me a spare jug. Still cool from the morning run.',
  },
  Kit: {
    role: 'Kite maker',
    terrain: 1,
    site: 'civic',
    gift: 'apples',
    exchangeThanks:
      'The kite came down in an apple tree. At least I climbed back with a snack for you.',
  },
  Marisol: {
    role: 'Net mender',
    terrain: 2,
    site: 'works',
    gift: 'cheese',
    exchangeThanks:
      'Have my wedge of hard cheese. It’s the kind that travels well on a boat.',
  },
  Bram: {
    role: 'Potter',
    terrain: 2,
    site: 'works',
    gift: 'milk',
    exchangeThanks:
      'The dairy traded milk for my little blue jugs. This one’s yours.',
  },
  Zuri: {
    role: 'Dyer',
    terrain: 0,
    site: 'civic',
    gift: 'wheat',
    exchangeThanks:
      'Two bundles from the mill, tied in blue. The ribbon’s yours too.',
  },
  Finn: {
    role: 'Fiddler',
    terrain: 3,
    site: 'gathering',
    gift: 'bread',
    exchangeThanks:
      'Our last audience paid us in loaves. Take one before the accordionist gets back.',
  },
} satisfies Record<string, Neighbor>;

type Name = keyof typeof neighbors;
interface RequestStory {
  resident: Name;
  title: string;
  invitation: string;
  thanks: string;
}

export const SUPPER_REQUEST: RequestStory = {
  resident: 'Bea',
  title: 'The morning market',
  invitation: recordedInvitation('the-morning-market'),
  thanks: 'Supper’s on. Come find us on the green!',
};

const requests: Record<Good, RequestStory[]> = {
  wheat: [
    {
      resident: 'Kit',
      title: 'Paste for a swallowtail',
      invitation: recordedInvitation('paste-for-a-swallowtail'),
      thanks: 'Look up! Both wings held all the way past the roof.',
    },
    {
      resident: 'Otis',
      title: 'Flour for the mill',
      invitation: recordedInvitation('flour-for-the-mill'),
      thanks: 'Rub a pinch between your fingers, Maya. Fine as snow.',
    },
    {
      resident: 'Nell',
      title: 'The signal cabin mouse',
      invitation: recordedInvitation('the-signal-cabin-mouse'),
      thanks: 'There goes the little tail! Now let’s shut the door gently.',
    },
    {
      resident: 'Ravi',
      title: 'Smoke for the hive',
      invitation: recordedInvitation('smoke-for-the-hive'),
      thanks: 'See her long golden back? Right in the middle of the comb.',
    },
    {
      resident: 'Zuri',
      title: 'White stars on indigo',
      invitation: recordedInvitation('white-stars-on-indigo'),
      thanks:
        'Watch when I rinse the paste. That crooked little star is Mochi’s.',
    },
    {
      resident: 'Bram',
      title: 'A smoky firing',
      invitation: recordedInvitation('a-smoky-firing'),
      thanks: 'Feathers on every bowl. No two marks came out alike.',
    },
  ],
  apples: [
    {
      resident: 'Ravi',
      title: 'Orchard picnic',
      invitation: recordedInvitation('orchard-picnic'),
      thanks:
        'She’s counted seven bees on one blossom. Hasn’t touched her apple yet.',
    },
    {
      resident: 'Hazel',
      title: 'Sunday apple pie',
      invitation: recordedInvitation('sunday-apple-pie'),
      thanks: 'Lift that tin, Maya. A whole constellation of pies!',
    },
    {
      resident: 'Zuri',
      title: 'The color under the peel',
      invitation: recordedInvitation('the-color-under-the-peel'),
      thanks: 'Butter yellow! I’ll press this swatch beside the recipe.',
    },
    {
      resident: 'Iona',
      title: 'The orchard landing',
      invitation: recordedInvitation('the-orchard-landing'),
      thanks:
        'You can spot the red from the opposite bank. I’ve inked it on the map.',
    },
    {
      resident: 'Kit',
      title: 'The kite-tree picnic',
      invitation: recordedInvitation('the-kite-tree-picnic'),
      thanks:
        'Three empty cores and a sky full of kites. That was a fair bargain.',
    },
  ],
  bread: [
    {
      resident: 'Iona',
      title: 'Bread for the ferry',
      invitation: recordedInvitation('bread-for-the-ferry'),
      thanks:
        'There’s the old mooring ring. Hold the chart steady while I mark it.',
    },
    {
      resident: 'Marisol',
      title: 'Lunch on the net loft',
      invitation: recordedInvitation('lunch-on-the-net-loft'),
      thanks:
        'We can see clean through the mesh now. Pass a slice up the ladder.',
    },
    {
      resident: 'Nell',
      title: 'The midnight relief',
      invitation: recordedInvitation('the-midnight-relief'),
      thanks: 'There’s their lantern in the window. They found the parcel.',
    },
    {
      resident: 'Alma',
      title: 'A room for the band',
      invitation: recordedInvitation('a-room-for-the-band'),
      thanks: 'Listen! They’re playing for the cook between mouthfuls.',
    },
    {
      resident: 'Finn',
      title: 'The breadboard dance',
      invitation: recordedInvitation('the-breadboard-dance'),
      thanks:
        'They handed the very last slice back to the fiddler. That’s manners.',
    },
  ],
  milk: [
    {
      resident: 'Bram',
      title: 'The pouring test',
      invitation: recordedInvitation('the-pouring-test'),
      thanks: 'Number three! A clean pour and not a drop down the side.',
    },
    {
      resident: 'Bea',
      title: 'Morning coffee',
      invitation: recordedInvitation('morning-coffee'),
      thanks:
        'Eight white coffees in eight blue cups. Just how they like them.',
    },
    {
      resident: 'Ravi',
      title: 'Honey custard',
      invitation: recordedInvitation('honey-custard'),
      thanks:
        'Maya, you get the first spoonful. Tell me if you can taste the clover.',
    },
    {
      resident: 'Marisol',
      title: 'Chowder for the quay',
      invitation: recordedInvitation('chowder-for-the-quay'),
      thanks: 'Here come the little boats, one bowl on each bow.',
    },
  ],
  cheese: [
    {
      resident: 'Finn',
      title: 'The rehearsal break',
      invitation: recordedInvitation('the-rehearsal-break'),
      thanks:
        'One wedge per musician. Two for the bass player, who brought the crackers.',
    },
    {
      resident: 'Theo',
      title: 'Cheese for the ferry',
      invitation: recordedInvitation('cheese-for-the-ferry'),
      thanks: 'Mochi can wave us off. The crew has enough to see us home.',
    },
    {
      resident: 'Nell',
      title: 'Between the bells',
      invitation: recordedInvitation('between-the-bells'),
      thanks: 'Six whole minutes and a proper lunch. There’s the second bell.',
    },
    {
      resident: 'Iona',
      title: 'The surveyor’s hamper',
      invitation: recordedInvitation('the-surveyors-hamper'),
      thanks:
        'The line reached bottom and there’s still daylight for a picnic.',
    },
  ],
};

export const ORCHARD_REQUEST = requests.apples[0];
export const FERRY_REQUEST = requests.bread[0];

export function isIonasFerry(order: Order) {
  return (
    order.resident === FERRY_REQUEST.resident &&
    order.title === FERRY_REQUEST.title
  );
}

export function nextResidentRequest(
  good: Good,
  serial: number,
  slot: number,
  district: District,
  board: Order[],
  recentResidents: string[],
  hasFerryPassage = false,
) {
  const offers = requests[good];
  const start = (serial + slot + district.id) % offers.length;
  const rotation = [...offers.slice(start), ...offers.slice(0, start)];
  const candidates = rotation.filter(
    (story) =>
      (!hasFerryPassage || story !== FERRY_REQUEST) &&
      board.every((order) => order.resident !== story.resident),
  );
  const unseen = candidates.filter(
    (story) => !recentResidents.includes(story.resident),
  );
  if (!unseen.length) {
    // All available visitors have been seen recently. Give the person who has
    // waited the longest the next turn.
    return candidates.reduce((oldest, story) =>
      recentResidents.indexOf(story.resident) >
      recentResidents.indexOf(oldest.resident)
        ? story
        : oldest,
    );
  }
  const local =
    serial % 3 === 0 &&
    unseen.find(
      (story) => neighbors[story.resident].terrain === district.terrain,
    );
  return local || unseen[0];
}

const stories = [SUPPER_REQUEST, ...Object.values(requests).flat()];
// A neighbor can trade part of the payment for pantry goods. Their price sits
// between a surplus sale and a full resident order for the same goods.
const exchanges = {
  wheat: { quantity: 2, cost: 15 },
  apples: { quantity: 2, cost: 24 },
  bread: { quantity: 1, cost: 18 },
  milk: { quantity: 1, cost: 16 },
  cheese: { quantity: 1, cost: 28 },
} satisfies Record<Good, { quantity: number; cost: number }>;

export function getResidentRequest(order: Order) {
  const story = stories.find(
    (item) => item.resident === order.resident && item.title === order.title,
  );
  if (!story)
    return {
      role: 'Village resident',
      site: 'market' as const,
      invitation: 'Would you bring my order to the market when it’s ready?',
      thanks: 'There’s my parcel. Thank you for bringing it, Maya!',
      exchange: null,
    };
  const person = neighbors[story.resident];
  const good = [person.gift, ...(Object.keys(exchanges) as Good[])].find(
    (good) => !order.needs[good] && exchanges[good].cost <= order.coins,
  );
  return {
    role: person.role,
    site: person.site,
    invitation: story.invitation,
    thanks: story.thanks,
    exchange:
      story === SUPPER_REQUEST || !good
        ? null
        : {
            good,
            quantity: exchanges[good].quantity,
            coins: order.coins - exchanges[good].cost,
            thanks:
              good === person.gift
                ? person.exchangeThanks
                : 'Take my share of the market basket. I put it aside for you.',
          },
  };
}
