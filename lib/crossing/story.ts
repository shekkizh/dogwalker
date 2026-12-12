// Positions follow the same order in each painting: crossing, then clockwise from the west.
type Stop = {
  name: string;
  art: string;
  type: 'crossing' | 'clue' | 'friend' | 'food' | 'finish';
  line: string;
  item: string;
};
const home: Stop = {
  name: 'Crossroads',
  art: '',
  type: 'crossing',
  line: '',
  item: '',
};
const friend = (name: string, line: string): Stop => ({
  name,
  art: 'ui/' + name.toLowerCase(),
  type: 'friend',
  line,
  item: name + ' joined you',
});
const clue = (name: string, art: string, item: string, line: string): Stop => ({
  name,
  art,
  type: 'clue',
  line,
  item,
});
const food = (name: string, line: string): Stop => ({
  name,
  art: 'ui/bread',
  type: 'food',
  line,
  item: 'Warm bread · +2 moves',
});
const finish = (name: string): Stop => ({
  name,
  art: '',
  type: 'finish',
  line: '',
  item: name,
});

type Puzzle = {
  title: string;
  prompt: string;
  options: string[];
  answer: number[];
  hint: string;
  reveal: string;
};
export type Point = [number, number];
export type Chapter = {
  map: string;
  place: string;
  name: string;
  intro: string;
  stops: Stop[];
  at: Point[];
  puzzle: Puzzle;
  target: number;
  // Paths indexed by their endpoints. The first group opens on even moves.
  gates: [number[], number[]];
  event: string;
  choices: [string, string][];
};
const river: Point[] = [
  [49, 52],
  [18, 48],
  [30, 29],
  [50, 24],
  [71, 30],
  [87, 48],
  [73, 68],
  [29, 68],
];

// Fewest moves for all three stars across either head start.
export const captainTargets = [6, 6, 5, 7];
export const baskets = [
  { art: 'ui/bread', kg: 3 },
  { art: 'ui/cheese', kg: 5 },
  { art: 'finds/garden', kg: 2 },
];
export const chapters: Chapter[] = [
  {
    map: 'river',
    place: 'Riverbend',
    name: 'The lost bell',
    target: 6,
    at: river,
    intro:
      'Mochi dug up Gran’s ferry bell. My name is scratched inside. They’re selling her boat tonight!',
    stops: [
      home,
      friend(
        'Bea',
        '“Maya! Your gran kept the oven going long after I’d locked up. I’ll bring a loaf and show you why.”',
      ),
      clue(
        'Old Willow',
        'finds/birches',
        'A tiny ferry',
        'My toy boat! Gran cut two notches in the bow. That’s how she marked our berth.',
      ),
      clue(
        'Stone Bridge',
        'finds/station',
        'A faded ticket',
        '“Admit one dog. After sunset only.” My first job was punching these for Gran. I was six.',
      ),
      food(
        'Windmill',
        'The miller slips me a warm roll. Mochi gets the crust, as stipulated in our contract.',
      ),
      finish('Ferry Dock'),
      friend(
        'June',
        '“I kept every lamp on the quay lit for her. Once, in a fog, she brought me home by the sound of my own wind chimes.”',
      ),
      clue(
        'Orchard',
        'finds/orchard',
        'A pressed blossom',
        'On the back, Gran’s handwriting. “Maya, my log is in the locker with our berth number and sailing time.”',
      ),
    ],
    gates: [[], []],
    event: '',
    puzzle: {
      title: 'The dock lockers',
      prompt: 'Which locker holds Gran’s log?',
      options: ['Berth 2 · Dawn', 'Berth 1 · Dusk', 'Berth 2 · Dusk'],
      answer: [2],
      hint: 'Count the notches on the boat. A night ticket rules out dawn.',
      reveal:
        'Every night for forty years, a crossing with zero fares. Someone has torn out the page with the passengers’ names. Tucked in the spine is a scrap of a railway timetable.',
    },
    choices: [
      ['Bake with Bea', 'Take a snack for one extra move.'],
      ['Train Mochi', 'Earn one extra fetch at the railway.'],
    ],
  },
  {
    map: 'rail',
    place: 'Heather Railway',
    name: 'The missing page',
    target: 6,
    intro:
      'Nell saw who tore the page out. To call her, we need three sounds. Red gates switch every move.',
    at: [
      [48, 53],
      [16, 50],
      [27, 30],
      [50, 23],
      [69, 32],
      [84, 51],
      [71, 70],
      [28, 70],
    ],
    stops: [
      home,
      clue(
        'Hay Barn',
        'finds/bench',
        'Wooden bird',
        'A whistle that sounds like a swallow. Gran called it the bird. “Play this before the bell.”',
      ),
      friend(
        'Finn',
        '“She paid me a penny to play while people boarded. I knew all their tunes. I’ll bring my fiddle.”',
      ),
      finish('Station'),
      clue(
        'Red Maple',
        'finds/green',
        'A signal bell',
        'Nell, the keeper, tied a note to the bell. “Leave this one until last.”',
      ),
      friend(
        'Otis',
        '“When I couldn’t afford the fare, she charged me a joke. Got a good one for tonight.”',
      ),
      clue(
        'Vineyard',
        'finds/shore',
        'Shell horn',
        'A shell with a mouthpiece. I can hear Nell now. “Blow the shell for the second note.”',
      ),
      food(
        'Pumpkins',
        'A loaf shaped like a little pumpkin. Mochi buries the stem.',
      ),
    ],
    gates: [
      [67, 17],
      [6, 1],
    ],
    event: 'Rail gates switch after each walk. Mochi can slip through.',
    puzzle: {
      title: 'The station call',
      prompt:
        'Play the three sounds in order to call Nell down from the signal box.',
      options: ['Bell', 'Shell', 'Bird'],
      answer: [2, 1, 0],
      hint: 'The horn sounds second and the bell rings last.',
      reveal:
        '“I tore that page out,” Nell says. “We were told to collect every unpaid fare. Your gran would’ve lost the boat. I hid the names where the tide comes in.”',
    },
    choices: [
      ['Take the train', 'Reach the coast one move early.'],
      ['Practice with Finn', 'Mochi learns a second fetch whistle.'],
    ],
  },
  {
    map: 'harbor',
    place: 'Saltwind Harbor',
    name: 'A debt of soup',
    target: 4,
    intro:
      'Nell hid the names in a tide safe. The key is a three-digit code. The tide changes which paths are dry after every walk.',
    at: [
      [48, 53],
      [16, 50],
      [27, 32],
      [48, 25],
      [69, 32],
      [85, 50],
      [72, 68],
      [29, 69],
    ],
    stops: [
      home,
      friend(
        'Marisol',
        '“Those debts? I mended nets on the crossing. She’d drop one at my feet and wink. Tonight I’ll bring a spare.”',
      ),
      food(
        'Fish Market',
        'Still-hot flatbread with sea salt. The gulls have filed a complaint.',
      ),
      clue(
        'Jetty',
        'finds/market',
        'Brass token',
        'There are three stalks of wheat. The first digit of the safe is the number of stalks on a fare token.',
      ),
      friend(
        'Bram',
        '“I made her soup bowls. She’d insist on a test run with chowder before she accepted each one. I’ve still got a stack.”',
      ),
      finish('Tide Safe'),
      clue(
        'Boatyard',
        'finds/bridge',
        'Glass float',
        'Two swirls, one red and one blue. The final digit is two less than the middle one.',
      ),
      clue(
        'Old Well',
        'finds/garden',
        'A lavender pouch',
        'In the pouch, a letter. “The middle digit is twice the first. Still counting on those fingers, little captain?”',
      ),
    ],
    gates: [
      [1, 23, 45, 67],
      [7, 12, 34, 56],
    ],
    event: 'Tide gates switch after each walk. Mochi can cross either way.',
    puzzle: {
      title: 'The tide safe',
      prompt: 'Set the three digits on the lock.',
      options: ['1', '2', '3', '4', '5', '6'],
      answer: [2, 5, 3],
      hint: 'Start with three stalks. Double it, then take away two.',
      reveal:
        'Mum’s name. Beside it Gran wrote “paid in soup”. All those nights I thought Mum was late from the hospital, she was feeding the whole night shift on Gran’s boat. The page is full of payments like that.',
    },
    choices: [
      ['Send for Mum', 'Mum brings supper and one extra move.'],
      ['Send for Nell', 'Take Nell’s whistle for an extra fetch.'],
    ],
  },
  {
    map: 'night',
    place: 'Riverbend',
    name: 'One more crossing',
    target: 6,
    at: river,
    intro:
      'Iona wants to buy the ferry. We have one crossing to change her mind. Let’s get supper aboard.',
    stops: [
      home,
      friend(
        'Hazel',
        '“I kept bees for her. Can’t work the late shift without something sweet. I’m in.”',
      ),
      clue(
        'Old Willow',
        'ui/bread',
        'Bread for the crew',
        'Bea hands me three kilos of warm bread. “Don’t let that dog unbalance the boat like last time!”',
      ),
      finish('Bridge'),
      clue(
        'Windmill',
        'ui/cheese',
        'Mill cheese',
        'Otis rolls five kilos of cheese down the path into my arms. Just a kilo heavier than Mochi!',
      ),
      friend(
        'Iona',
        '“I thought I’d turn her into a houseboat. Show me what I’d be taking away.”',
      ),
      clue(
        'Garden',
        'finds/garden',
        'Flowers for the table',
        'Two kilos of lavender, tied with Mum’s blue ribbon. I’ll have to balance the load before we leave.',
      ),
      food(
        'Orchard',
        'A slice of apple bread for the last stretch. Somewhere over the water, a fiddle starts up.',
      ),
    ],
    gates: [
      [1, 6, 7, 12, 56],
      [17, 3, 4],
    ],
    event: 'Lantern gates switch every walk. Fetch works through gates.',
    puzzle: {
      title: 'All aboard',
      prompt:
        'Balance the ferry. Tap a basket to switch sides. Mochi won’t budge.',
      options: ['Bread', 'Cheese', 'Flowers'],
      answer: [1, 2],
      hint: 'Aim for 7 kg on each side. Leave the bread with Mochi.',
      reveal:
        'Mum wades out in her nurse’s coat, shoes in hand. “I know you,” Iona whispers. “You fed me for a week when Dad was on your ward.” She tears up her offer. Mum turns the bell over. “Your gran always knew who’d take her place.”',
    },
    choices: [
      ['Ring from the boat', 'Take the helm of the night ferry.'],
      ['Ring from the bank', 'Make the boat a travelling kitchen.'],
    ],
  },
];
export const ending = [
  [
    'The night captain',
    'I take the wheel. Mum ties Gran’s bell to Mochi’s collar. He shakes himself and the whole bank cheers. Tomorrow’s first booking is a little girl and her dog. I’ve already punched the ticket.',
  ],
  [
    'A table on the tide',
    'We lash the tables to the deck. Now we bring supper to every landing, right up to the hospital steps. Mochi wears Gran’s bell. With every wag, another place is set.',
  ],
];

export const passengerMemories: Record<string, string> = {
  Bea: 'Bea opens the oven to show me the names carved in the door. A whole village of night owls.',
  June: 'One by one, June’s lamps wink on along the quay.',
  Finn: 'Finn plays the station call as a waltz and Mum asks me to dance.',
  Otis: 'Otis pays his fare with a joke so bad we give him change.',
  Marisol:
    'Marisol shows me how to mend a net without spilling a drop of soup.',
  Bram: 'Everyone drinks a toast out of Bram’s soup bowls.',
  Hazel: 'Hazel passes round her jar of midnight honey.',
  Iona: 'Iona trades her houseboat plans for a place at the table. By midnight she’s drawing us a bigger one.',
};
