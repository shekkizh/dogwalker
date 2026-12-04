import { sprite, type Sprite } from './sprites.ts';
import {
  buildingSprite,
  freightPlatform,
  gatheringScene,
  serviceSprites,
} from './scenery-art.ts';
import { surveyLanding } from './town-art-assets.ts';
import { recordedInvitation } from './resident-voice.ts';
import type { HeroActivity } from './hero-route.ts';
import type { CommonsKind } from './commons.ts';
import type { Good } from './simulation.ts';
import type { VenueWorkId } from './venue-work.ts';
export type { VenueActivity } from './venue-work.ts';

interface Visit {
  resident: string;
  label: string;
  target: 'station' | 'market' | 'gathering' | 'civic';
  activity: HeroActivity;
  detail: string;
  memory: string;
  again: string;
}

export interface GreenVenue {
  name: string;
  work: VenueWorkId;
  host: string;
  description: string;
  art: Sprite;
  invitation: string;
  welcome: string;
  together: string;
  lanterns?: boolean;
  gift?: { good: Good; amount: number; label: string };
  choices: readonly [Visit, Visit];
}

export interface GreenChapter {
  host: string;
  good: 'apples' | 'wheat';
  amount: number;
  occasion: string;
  ask: string;
  contribute: string;
  invited: string;
  join: string;
  decision: string;
  art: Sprite;
  venues: Record<CommonsKind, GreenVenue>;
}

export const RIVERBEND: GreenChapter = {
  host: 'Bea',
  good: 'wheat',
  amount: 3,
  occasion: 'Bea’s supper',
  ask: `“${recordedInvitation('the-morning-market')}”`,
  contribute: 'Bring wheat to Bea',
  invited:
    'Bea has baked the bread. She’s saved you and Mochi a spot at the table.',
  join: 'Join Bea for supper',
  decision:
    '“Pull up a chair, Maya. Nobody’s eaten together here in years. What should we keep on the green?”',
  art: gatheringScene('commons-supper', 240, 147, 2),
  venues: {
    kitchen: {
      name: 'Community kitchen',
      work: 'supper',
      host: 'Bea',
      description:
        'Open a kitchen with Bea. Cook with Otis or save a late supper for Alma.',
      art: gatheringScene('community-kitchen', 309, 242, 2.05),
      invitation: 'Invite a neighbor',
      welcome: 'The stove is warm. Who gets the first place at the table?',
      together:
        'Otis leaves a stamped loaf for Alma after her shift. There’s always a place set for her now.',
      choices: [
        {
          label: 'Bake with Otis',
          resident: 'Otis',
          target: 'gathering',
          activity: 'bake',
          detail:
            'Otis brought his mother’s bread stamp. He wants to try it on a warm loaf.',
          memory:
            'Flour on his sleeves, Otis presses a little sun into the loaf. He cuts the first slice for Bea.',
          again:
            'Otis lets Maya stamp the bread this time. The two suns rise side by side in the oven.',
        },
        {
          label: 'Save Alma a seat',
          resident: 'Alma',
          target: 'gathering',
          activity: 'deliver',
          detail:
            'Alma works through supper at the inn. Keep a bowl warm for her.',
          memory:
            'Alma unties her apron and sits down. For once, someone else brings her supper.',
          again:
            'Alma pulls her chair up beside Maya. She already knows where Bea keeps the spoons.',
        },
      ],
    },
    garden: {
      name: 'Lantern garden',
      work: 'lanterns',
      host: 'June',
      description:
        'Plant a lantern garden with June. Light the way home from the station or the market.',
      art: gatheringScene('lantern-garden', 310, 259, 2.1),
      invitation: 'Choose a path to light',
      welcome: 'The lanterns are lit. Who will you and Mochi walk home?',
      together:
        'Hazel ties flowers to Theo’s station lantern. After the last train, they walk back to June’s garden together.',
      lanterns: true,
      choices: [
        {
          label: 'Light the station path',
          resident: 'Theo',
          target: 'station',
          activity: 'celebrate',
          detail:
            'Theo gets off the last train. Take a light to the station with Mochi.',
          memory:
            'Theo steps off the last train and spots Maya’s light. Mochi leads him back to June’s garden.',
          again:
            'When the train slows, Theo is watching for the lantern. He keeps a biscuit in his coat for Mochi.',
        },
        {
          label: 'Light the market path',
          resident: 'Hazel',
          target: 'market',
          activity: 'celebrate',
          detail:
            'Hazel is folding her stall in the dark. Take a light to the market with Mochi.',
          memory:
            'Hazel follows the lanterns from her empty stall. She brings June the last flowers from her cart.',
          again:
            'Hazel waits by the shuttered stall with fresh flowers. Mochi knows the way back without a word.',
        },
      ],
    },
  },
};

const riverside: GreenChapter = {
  host: 'Iona',
  good: 'wheat',
  amount: 2,
  occasion: 'The river survey',
  ask: '“Two handfuls of wheat will make enough paste for my river charts. The last flood peeled every one off the posts.”',
  contribute: 'Bring 2 wheat for the charts',
  invited:
    'Iona smooths the damp charts against the boards. There’s a bend in the river she can’t name.',
  join: 'Read the river with Iona',
  decision:
    '“Zuri knows this bank by its colors. I know it by its depth. Which shall we teach people to read?”',
  art: serviceSprites.ferry,
  venues: {
    kitchen: {
      name: 'River dye house',
      work: 'dyeHouse',
      host: 'Zuri',
      description:
        'Boil willow bark for cloth and print the river’s bends onto a length of linen.',
      art: sprite('life/river-dye-house', 1, 288),
      invitation: 'Join the dye pot',
      welcome:
        'A wet length of linen hangs over the beam. Zuri has left one end blank.',
      gift: { good: 'apples', amount: 3, label: '3 apples' },
      together:
        'Iona holds the cloth while Zuri draws the final bend. Their river map is long enough to wrap around the whole table.',
      choices: [
        {
          resident: 'Zuri',
          label: 'Try the bark bath',
          target: 'gathering',
          activity: 'churn',
          detail: 'Zuri needs a second pair of hands to turn the linen evenly.',
          memory:
            'The linen comes out gold. Zuri folds a dry corner back so Maya can see what the bark has done.',
          again:
            'Zuri hands Maya a knotted bundle. The folds leave pale islands in the gold.',
        },
        {
          resident: 'Iona',
          label: 'Print the river bend',
          target: 'market',
          activity: 'build',
          detail: 'Take Iona’s hand-cut printing block to the market table.',
          memory:
            'Iona rolls back the cloth. A willow bends over the printed bank exactly where it stands outside.',
          again:
            'Maya adds the sandbar from memory. Iona checks her notes and nods.',
        },
      ],
    },
    garden: {
      name: 'Survey landing',
      work: 'landing',
      host: 'Iona',
      description:
        'Fit a gauge to the landing and mark the deep channel for the next boat.',
      art: surveyLanding,
      invitation: 'Go down to the landing',
      welcome:
        'The ferry has left a dark tide mark on the gauge. Iona wants a reading before it dries.',
      gift: { good: 'bread', amount: 2, label: '2 loaves' },
      together:
        'The ferry noses through the deep channel between Zuri’s flags. Iona puts the old sounding pole back in its rack.',
      choices: [
        {
          resident: 'Iona',
          label: 'Sound the channel',
          target: 'station',
          activity: 'build',
          detail: 'Take a sounding beside Iona at the landing.',
          memory:
            'Iona steadies the pole. Maya calls the depth and Mochi shakes river water over their notes.',
          again:
            'Maya reads the new mark first. The river fell by the width of her thumb.',
        },
        {
          resident: 'Zuri',
          label: 'Hang the channel flags',
          target: 'gathering',
          activity: 'build',
          detail:
            'Zuri has cut two strips of cloth bright enough to see from a boat.',
          memory:
            'Zuri pulls the line tight. Two red flags catch the wind on opposite banks.',
          again: 'A boatman waves at Zuri as Maya replaces the frayed flag.',
        },
      ],
    },
  },
};

const valley: GreenChapter = {
  host: 'Ravi',
  good: 'apples',
  amount: 2,
  occasion: 'The blossom count',
  ask: '“Bring two apples from the old trees. Kit and I want to save their pips before this orchard is replanted.”',
  contribute: 'Bring 2 apples to Ravi',
  invited:
    'Ravi opens each apple across its middle. Kit sets aside two paper envelopes for the pips.',
  join: 'Count the pips with Ravi',
  decision:
    '“The hives need late blossoms, and Kit needs a clear run for her kites. Which patch shall we keep?”',
  art: buildingSprite('orchard', 0),
  venues: {
    kitchen: {
      name: 'Honey orchard',
      work: 'hives',
      host: 'Ravi',
      description: 'Grow the next row of apple trees beside Ravi’s hives.',
      art: sprite('life/honey-orchard', 1, 288),
      invitation: 'Step into the orchard',
      welcome:
        'Ravi opens the gate with his elbow. He’s carrying a tray of tiny shoots.',
      gift: { good: 'apples', amount: 4, label: '4 apples' },
      together:
        'Kit’s paper bees hang from Ravi’s young trees. Children count every real bee that lands beside one.',
      choices: [
        {
          resident: 'Ravi',
          label: 'Set out the saplings',
          target: 'gathering',
          activity: 'build',
          detail:
            'Help Ravi line up the young trees within flight of the hives.',
          memory:
            'Ravi pats the last root bed flat. A bee lands on his boot while he waters it.',
          again:
            'Ravi measures the tallest shoot against Maya’s sleeve. It has grown a finger.',
        },
        {
          resident: 'Kit',
          label: 'Fold the paper bees',
          target: 'market',
          activity: 'build',
          detail:
            'Kit has brought yellow paper to mark each row for the blossom count.',
          memory:
            'Maya creases the wings while Kit inks the stripes. Mochi follows the paper bees all the way back.',
          again: 'Kit folds a bee small enough to perch on Maya’s thumbnail.',
        },
      ],
    },
    garden: {
      name: 'Kite meadow',
      work: 'kites',
      host: 'Kit',
      description:
        'Open the windward meadow for kite flights and give the hives a sheltered edge.',
      art: sprite('life/kite-meadow', 1, 288),
      invitation: 'Fly from the meadow',
      welcome:
        'Kit has a spool in each pocket. Ravi is watching the long grass for a gust.',
      gift: { good: 'cheese', amount: 2, label: '2 cheeses' },
      together:
        'Kit flies a yellow kite when the wind is gentle enough to open the hives. Ravi can see it from every row.',
      choices: [
        {
          resident: 'Kit',
          label: 'Launch the swallow kite',
          target: 'gathering',
          activity: 'celebrate',
          detail: 'Hold the split tail while Kit pays out the line.',
          memory:
            'The line jerks in Maya’s palm. Kit whoops as the swallow clears the mill roof.',
          again:
            'Kit lets Maya reel the kite back through a loop. Mochi runs its shadow down.',
        },
        {
          resident: 'Ravi',
          label: 'Weave the windbreak',
          target: 'civic',
          activity: 'build',
          detail:
            'Weave willow around the hives with Ravi at the edge of the meadow.',
          memory:
            'Ravi tucks the last willow end away. On the other side of the fence the grass goes still.',
          again:
            'Ravi bends a fresh shoot through the fence. Its roots have already taken hold.',
        },
      ],
    },
  },
};

const harbor: GreenChapter = {
  host: 'Marisol',
  good: 'wheat',
  amount: 2,
  occasion: 'The net loft breakfast',
  ask: '“Two wheat for the griddle? The net crew missed breakfast when the tide came in early.”',
  contribute: 'Bring 2 wheat to the net loft',
  invited:
    'Bram turns the first flatbread in a clay pan. Marisol sends the crew up from the quay.',
  join: 'Eat with the net crew',
  decision:
    '“The loft’s ours to keep. Shall we put in a kiln, or leave the whole floor free to mend sails?”',
  art: serviceSprites.ferry,
  venues: {
    kitchen: {
      name: 'Salt kiln',
      work: 'kiln',
      host: 'Bram',
      description: 'Make salt-glazed cups for the boats that call at the quay.',
      art: sprite('life/salt-kiln', 1, 288),
      invitation: 'Help at the kiln',
      welcome:
        'The kiln door is open. Bram has a fresh board of clay ready to shape.',
      gift: { good: 'bread', amount: 3, label: '3 loaves' },
      together:
        'Marisol strings Bram’s cups above the galley stove. Even in a swell they hang level.',
      choices: [
        {
          resident: 'Bram',
          label: 'Throw a galley cup',
          target: 'gathering',
          activity: 'churn',
          detail: 'Wet the clay while Bram turns the wheel.',
          memory:
            'Bram guides Maya’s thumb into the clay. A low, wide cup rises between their hands.',
          again:
            'This time the rim comes out even. Bram scratches Maya’s initials under the base.',
        },
        {
          resident: 'Marisol',
          label: 'Knot a cup sling',
          target: 'station',
          activity: 'build',
          detail:
            'Carry a fired cup to Marisol and learn her three-strand sling.',
          memory:
            'Marisol tips the sling nearly sideways. The cup stays put and Maya asks to try the knot again.',
          again:
            'Marisol closes her eyes while Maya ties. She finds all three knots by touch.',
        },
      ],
    },
    garden: {
      name: 'Sailmakers’ loft',
      work: 'loft',
      host: 'Marisol',
      description:
        'Spread the sailcloth on the loft floor and repair the launch together.',
      art: sprite('life/sailmakers-loft', 1, 288),
      invitation: 'Help mend the sail',
      welcome:
        'Daylight is shining through a tear in the sail. Marisol has circled it in chalk.',
      gift: { good: 'cheese', amount: 2, label: '2 cheeses' },
      together:
        'Marisol’s patched sail snaps open over the harbor. Bram recognizes the crescent of his clay stamp from shore.',
      choices: [
        {
          resident: 'Marisol',
          label: 'Stitch the storm patch',
          target: 'gathering',
          activity: 'build',
          detail: 'Stretch the sailcloth tight for Marisol’s needle.',
          memory:
            'Marisol runs her palm over the new seam. No light comes through when Maya holds it up.',
          again: 'Marisol threads a second needle. This seam is Maya’s to sew.',
        },
        {
          resident: 'Bram',
          label: 'Fit the sail weights',
          target: 'market',
          activity: 'deliver',
          detail: 'Pick up Bram’s smooth clay weights for the loft floor.',
          memory:
            'Bram slides a weight along the cloth. Its rounded edge leaves every thread intact.',
          again:
            'Bram makes a second set small enough for the children’s model boat.',
        },
      ],
    },
  },
};

const railway: GreenChapter = {
  host: 'Nell',
  good: 'apples',
  amount: 2,
  occasion: 'The platform interval',
  ask: '“The train waits just long enough to share two apples. Come meet the man who plays for the last carriage.”',
  contribute: 'Bring 2 apples to the platform',
  invited:
    'Finn slips his fiddle under his arm. Nell has cut the apples into quarters on her signal box step.',
  join: 'Take a break with Nell',
  decision:
    '“People spend a long time on this platform. Shall we give them a tea room or a place for Finn to play?”',
  art: freightPlatform,
  venues: {
    kitchen: {
      name: 'Whistle-stop tea room',
      work: 'teaRoom',
      host: 'Nell',
      description:
        'Keep the kettle on between trains and pack a warm supper for the guard.',
      art: sprite('life/whistle-stop-tea-room', 1, 288),
      invitation: 'Take the tea round',
      welcome:
        'Nell knows how long the water takes. The lid will rattle just as the train arrives.',
      gift: { good: 'bread', amount: 2, label: '2 loaves' },
      together:
        'Finn plays the same three notes whenever the tea is ready. The guard listens for them from the last carriage.',
      choices: [
        {
          resident: 'Nell',
          label: 'Pack the guard’s supper',
          target: 'station',
          activity: 'deliver',
          detail:
            'Find Nell at the platform with a warm parcel for the night guard.',
          memory:
            'Nell passes the parcel through the guard’s little window. A mitten waves back.',
          again:
            'The guard returns the empty tin with a note for Nell tucked inside.',
        },
        {
          resident: 'Finn',
          label: 'Call the tea round',
          target: 'gathering',
          activity: 'celebrate',
          detail: 'Help Finn find a tune that carries over a boiling kettle.',
          memory:
            'Maya taps three beats against her cup. Finn plays them back higher and the whole room looks up.',
          again:
            'Three notes in, the passengers start passing cups down the table.',
        },
      ],
    },
    garden: {
      name: 'Platform bandstand',
      work: 'bandstand',
      host: 'Finn',
      description:
        'Give the waiting passengers a concert that fits between two signals.',
      art: sprite('life/platform-bandstand', 1, 288),
      invitation: 'Play the interval',
      welcome:
        'Finn lifts his bow. Across the tracks Nell is watching the clock.',
      gift: { good: 'apples', amount: 4, label: '4 apples' },
      together:
        'Finn’s tune ends as Nell raises the signal. For the length of one last note, the platform goes quiet.',
      choices: [
        {
          resident: 'Finn',
          label: 'Tap the fiddle rhythm',
          target: 'gathering',
          activity: 'celebrate',
          detail: 'Keep time on the boards while Finn tries a new reel.',
          memory:
            'Finn stamps his heel exactly where Maya claps. By the second verse their feet agree.',
          again:
            'Finn leaves a bar silent. The waiting passengers clap it back to him.',
        },
        {
          resident: 'Nell',
          label: 'Time the last chorus',
          target: 'station',
          activity: 'deliver',
          detail:
            'Take Nell’s whistle cue to the bandstand before the signal changes.',
          memory:
            'Nell drops her hand. Maya catches Finn’s eye in time for one last chorus.',
          again:
            'Nell holds up two fingers. Today’s late train leaves room for an encore.',
        },
      ],
    },
  },
};

export const DISTRICT_CHAPTERS = [riverside, valley, harbor, railway] as const;
