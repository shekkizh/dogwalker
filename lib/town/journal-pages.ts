import type { Town } from './town-state.ts';
import {
  getJournalRoutes,
  KEEPSAKES,
  outingSeries,
  type KeepsakeId,
  type OutingRoute,
} from './maya-journal.ts';

const entries = {
  wheat: {
    summaries: [
      'Bea drew a braid of dough in the margin of her recipe. Maya wants to try it before the morning deliveries.',
      'Bea brought a longer table out to the green. Maya can bake the first loaf for the neighbors sitting down together.',
      'Maya has a recipe of her own now. There’s time for an errand before she visits the field and puts it in the oven.',
    ],
    memories: [
      'My first loaf leaned to one side. Bea saved the crooked heel for me.',
      'This time I knew when to pull the loaf out by its smell.',
      'Bea let me pencil my own version into the margin.',
    ],
  },
  leaf: {
    summaries: [
      'Mochi keeps bringing Maya the same kind of leaf. She wants to find its tree and draw the way home.',
      'Maya remembers the path this time. She and Mochi can bring home an apple and share the story on a delivery.',
      'Maya would like the neighbors to see the tree that started her notebook. A fresh picking will make a good invitation.',
    ],
    memories: [
      'An apple leaf stuck to his nose all the way home. I traced it here.',
      'Mochi stopped at the turn before I did. He remembers our route.',
      'I can draw this path without looking. Mochi still finds something new.',
    ],
  },
  bell: {
    summaries: [
      'A copper bell rings before the milk cart appears. Maya offered to help with the first neighborhood round.',
      'Mochi knows the morning bell. Maya has promised him a walk after she helps with the milk.',
      'The cart driver put an extra cup on the table. Maya wants to finish an errand and take fresh milk to the gathering.',
    ],
    memories: [
      'The bell was softer up close. I could hear the milk sloshing in the pail.',
      'I recognized half the customers before they said hello.',
      'They saved me the bell from the old cart. It rings on my satchel now.',
    ],
  },
  wheel: {
    summaries: [
      'There is room at the cheesemakers’ table for one small wheel. Maya promises to bring it herself.',
      'A neighbor asked for another wheel after the fair. Maya can finish it at the creamery before the delivery round.',
      'The makers have put Maya in charge of the next wheel. First she needs to finish an errand, then bring the milk herself.',
    ],
    memories: [
      'I was nervous until someone asked for a second slice.',
      'I remembered to turn the wheel this time. The rind came out just right.',
      'They left a place card beside the cutting board. It had my name on it.',
    ],
  },
  lantern: {
    summaries: [
      'A neighbor has set one lantern aside. Maya can help finish the errands and hang it before everyone gathers.',
      'Maya wants to hear how the village sounds when a gathering ends. Mochi is coming along for the walk home.',
      'Maya has learned the way between the houses. She and Mochi can walk it before the errands and the evening gathering.',
    ],
    memories: [
      'I tied the last lantern low enough for the littlest neighbor to reach.',
      'We lingered after the last song. Nobody hurried to take the lanterns down.',
      'They handed me the lantern string before I even asked.',
    ],
  },
  compass: {
    summaries: [
      'Someone left a blank corner on the ferry map. Maya asked Mochi to help her fill it in.',
      'Maya turns her drawing around to see how the path looks on the way home. Mochi will lead before the deliveries.',
      'Maya drew the route in both directions. Taking two delivery rounds with a walk between them will test her arrows.',
    ],
    memories: [
      'I marked the place where the river first comes into view.',
      'I added a crooked arrow for the shortcut the cart drivers use.',
      'The ferryman pointed someone to my drawing. It got them home.',
    ],
  },
} satisfies Record<
  KeepsakeId,
  { summaries: [string, string, string]; memories: [string, string, string] }
>;

export function getMayaJournal(town: Town) {
  const state = town.journal;
  const { active, offers } = getJournalRoutes(town, true);
  function page(outing: OutingRoute) {
    const entry = entries[outing.keepsake];
    const index = state.ranks[outing.keepsake] % entry.memories.length;
    return {
      ...outing,
      summary: entry.summaries[index],
      ending: entry.memories[index],
    };
  }
  return {
    completed: state.completed,
    ferry: state.ferry,
    wearing: state.wearing,
    keepsakes: (Object.keys(KEEPSAKES) as KeepsakeId[]).map((id) => {
      const count = state.ranks[id];
      const { memories } = entries[id];
      return {
        id,
        ...KEEPSAKES[id],
        count,
        memory: count ? memories[(count - 1) % memories.length] : null,
        pages: memories.slice(0, count).map((quote, index) => ({
          title: outingSeries[id].titles[index],
          quote,
        })),
      };
    }),
    active: active && { ...active, outing: page(active.outing) },
    offers: offers.map(page),
  };
}
