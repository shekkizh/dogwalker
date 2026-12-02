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
    gift: 'wheat',
    exchangeThanks:
      'This is the good grain from the top bin. Keep it dry on the walk home.',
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
  invitation:
    'We used to eat together on the green. Bring me three wheat and I’ll bake for everyone.',
  thanks: 'Supper’s on. Come find us on the green!',
};

const requests: Record<Good, RequestStory[]> = {
  wheat: [
    {
      resident: 'Kit',
      title: 'Paste for a swallowtail',
      invitation:
        'The paper tears when the wind picks up. Wheat paste will hold these wing tips together.',
      thanks: 'Look up! Both wings held all the way past the roof.',
    },
    {
      resident: 'Otis',
      title: 'Flour for the mill',
      invitation:
        'I’ve cut new grooves in the millstone. Could you bring the first grain to run through it?',
      thanks: 'Rub a pinch between your fingers, Maya. Fine as snow.',
    },
    {
      resident: 'Nell',
      title: 'The signal cabin mouse',
      invitation:
        'A mouse has made a nest in my flag drawer. A trail of grain should lead her out to the shed.',
      thanks: 'There goes the little tail! Now let’s shut the door gently.',
    },
    {
      resident: 'Ravi',
      title: 'Smoke for the hive',
      invitation:
        'I’m checking on a new queen. Dry stalks make a gentle smoke that keeps her bees settled.',
      thanks: 'See her long golden back? Right in the middle of the comb.',
    },
    {
      resident: 'Zuri',
      title: 'White stars on indigo',
      invitation:
        'A dab of wheat paste keeps the blue off my cloth. Will you help me print a sky full of stars?',
      thanks:
        'Watch when I rinse the paste. That crooked little star is Mochi’s.',
    },
    {
      resident: 'Bram',
      title: 'A smoky firing',
      invitation:
        'Can you spare a sheaf? Straw leaves a smoky feather mark on each pot as it cools.',
      thanks: 'Feathers on every bowl. No two marks came out alike.',
    },
  ],
  apples: [
    {
      resident: 'Ravi',
      title: 'Orchard picnic',
      invitation:
        'My new apprentice is nervous around the hives. Bring apples and we can eat where she can watch the bees.',
      thanks:
        'She’s counted seven bees on one blossom. Hasn’t touched her apple yet.',
    },
    {
      resident: 'Hazel',
      title: 'Sunday apple pie',
      invitation:
        'My smallest pastry cutter leaves a star on every lid. I just need apples for the filling.',
      thanks: 'Lift that tin, Maya. A whole constellation of pies!',
    },
    {
      resident: 'Zuri',
      title: 'The color under the peel',
      invitation:
        'My dye book promises yellow from apple bark. I want to try the peels before I take a branch.',
      thanks: 'Butter yellow! I’ll press this swatch beside the recipe.',
    },
    {
      resident: 'Iona',
      title: 'The orchard landing',
      invitation:
        'The orchard boat lost its landing sign. Bring bright apples for the basket on the new marker.',
      thanks:
        'You can spot the red from the opposite bank. I’ve inked it on the map.',
    },
    {
      resident: 'Kit',
      title: 'The kite-tree picnic',
      invitation:
        'Three children are untangling my kite lines. I promised them a picnic under the tree.',
      thanks:
        'Three empty cores and a sky full of kites. That was a fair bargain.',
    },
  ],
  bread: [
    {
      resident: 'Iona',
      title: 'Bread for the ferry',
      invitation:
        'I’m tracing the old ferry line. Bring bread for the boatman and he’ll take us past the lost landing.',
      thanks:
        'There’s the old mooring ring. Hold the chart steady while I mark it.',
    },
    {
      resident: 'Marisol',
      title: 'Lunch on the net loft',
      invitation:
        'It takes four hands to stretch this seine. Bring bread and we can eat up here while the knots set.',
      thanks:
        'We can see clean through the mesh now. Pass a slice up the ladder.',
    },
    {
      resident: 'Nell',
      title: 'The midnight relief',
      invitation:
        'The night crew is arriving on the last train. I’d like to leave bread in their little red cabin.',
      thanks: 'There’s their lantern in the window. They found the parcel.',
    },
    {
      resident: 'Alma',
      title: 'A room for the band',
      invitation:
        'The band brought five trumpets and no breakfast. I can toast bread for them before rehearsal.',
      thanks: 'Listen! They’re playing for the cook between mouthfuls.',
    },
    {
      resident: 'Finn',
      title: 'The breadboard dance',
      invitation:
        'Nobody will sit down while the tune is playing. Bring bread we can pass along the row.',
      thanks:
        'They handed the very last slice back to the fiddler. That’s manners.',
    },
  ],
  milk: [
    {
      resident: 'Bram',
      title: 'The pouring test',
      invitation:
        'I’ve pinched six jug spouts six different ways. Milk shows a dribble better than water.',
      thanks: 'Number three! A clean pour and not a drop down the side.',
    },
    {
      resident: 'Bea',
      title: 'Morning coffee',
      invitation:
        'The first ferry is already unloading. Could you spare milk for the crew’s breakfast coffee?',
      thanks:
        'Eight white coffees in eight blue cups. Just how they like them.',
    },
    {
      resident: 'Ravi',
      title: 'Honey custard',
      invitation:
        'The hives yielded a single jar of spring honey. With milk I can make a custard everyone can taste.',
      thanks:
        'Maya, you get the first spoonful. Tell me if you can taste the clover.',
    },
    {
      resident: 'Marisol',
      title: 'Chowder for the quay',
      invitation:
        'The day boats brought home leeks and fish. I’ve a chowder waiting on one last pour of milk.',
      thanks: 'Here come the little boats, one bowl on each bow.',
    },
  ],
  cheese: [
    {
      resident: 'Finn',
      title: 'The rehearsal break',
      invitation:
        'The bass player packed crackers for the whole band. Can you bring something to put on them?',
      thanks:
        'One wedge per musician. Two for the bass player, who brought the crackers.',
    },
    {
      resident: 'Theo',
      title: 'Cheese for the ferry',
      invitation:
        'We’ve a long crossing against the current. A wedge of cheese keeps the crew going until we land.',
      thanks: 'Mochi can wave us off. The crew has enough to see us home.',
    },
    {
      resident: 'Nell',
      title: 'Between the bells',
      invitation:
        'I have six minutes between the up and down trains. Leave me a cheese wedge I can eat on my feet.',
      thanks: 'Six whole minutes and a proper lunch. There’s the second bell.',
    },
    {
      resident: 'Iona',
      title: 'The surveyor’s hamper',
      invitation:
        'We’re sounding the deep bend today. Cheese will keep in our hamper until the last line comes in.',
      thanks:
        'The line reached bottom and there’s still daylight for a picnic.',
    },
  ],
};

export const ORCHARD_REQUEST = requests.apples[0];
export const FERRY_REQUEST = requests.bread[0];

export function nextResidentRequest(
  good: Good,
  serial: number,
  slot: number,
  district: District,
  board: Order[],
  recentResidents: string[],
) {
  const offers = requests[good];
  const start = (serial + slot + district.id) % offers.length;
  const rotation = [...offers.slice(start), ...offers.slice(0, start)];
  const candidates = rotation.filter((story) =>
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
  const gift = exchanges[person.gift];
  return {
    role: person.role,
    site: person.site,
    invitation: story.invitation,
    thanks: story.thanks,
    exchange:
      story === SUPPER_REQUEST || order.coins < gift.cost
        ? null
        : {
            good: person.gift,
            quantity: gift.quantity,
            coins: order.coins - gift.cost,
            thanks: person.exchangeThanks,
          },
  };
}
