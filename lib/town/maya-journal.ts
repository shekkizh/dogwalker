import {
  BUILDINGS,
  type District,
  type Good,
  type Town,
  type TownAction,
} from './town-state.ts';

export type KeepsakeId =
  | 'wheat'
  | 'leaf'
  | 'bell'
  | 'wheel'
  | 'lantern'
  | 'compass';
export const KEEPSAKES = {
  wheat: {
    name: 'Golden wheat pin',
    description: 'A spray of wheat, bent from brass wire.',
  },
  leaf: {
    name: 'Pressed leaf',
    description: 'Mochi’s favorite apple leaf, sealed under glass.',
  },
  bell: {
    name: 'Little copper bell',
    description: 'A dairy bell small enough to sew onto a satchel.',
  },
  wheel: {
    name: 'Dairy rosette',
    description: 'A blue ribbon from the cheesemakers’ table.',
  },
  lantern: {
    name: 'Paper lantern',
    description: 'A red enamel lantern with a tiny golden wick.',
  },
  compass: {
    name: 'Brass compass',
    description: 'A pocket compass with two towns scratched into its lid.',
  },
} satisfies Record<KeepsakeId, { name: string; description: string }>;

const keys = Object.keys(KEEPSAKES) as KeepsakeId[];
export interface MayaJournalStep {
  kind: 'collect' | 'deliver' | 'handoff' | 'gather' | 'scent';
  district: number;
  good?: Good;
  label: string;
  detail: string;
}
interface Plan {
  theme: KeepsakeId;
  from: number;
  to: number;
  personalDelivery?: true;
}
export type LandingMark = 'ring' | 'tide';
export interface MayaJournalState {
  completed: number;
  attempts: number;
  ranks: Record<KeepsakeId, number>;
  wearing: KeepsakeId | null;
  active: { plan: Plan; attempt: number; step: number } | null;
  ferry?: 'invited' | LandingMark;
}
export type JournalAction =
  | { type: 'chartLanding'; mark: LandingMark }
  | { type: 'startOuting'; id: string }
  | { type: 'deliverOuting'; id: string; district: number }
  | { type: 'abandonOuting'; id: string }
  | { type: 'claimOuting'; id: string }
  | { type: 'wearKeepsake'; id: KeepsakeId | null };

const stories = {
  wheat: {
    title: 'The crooked loaf',
    summary:
      'Bea drew a braid of dough in the margin of her recipe. Maya wants to try it before the morning deliveries.',
    memories: [
      'My first loaf leaned to one side. Bea saved the crooked heel for me.',
      'This time I knew when to pull the loaf out by its smell.',
      'Bea let me pencil my own version into the margin.',
    ],
    coins: 24,
    xp: 10,
  },
  leaf: {
    title: 'Mochi and the windfall',
    summary:
      'Mochi keeps bringing Maya the same kind of leaf. She wants to find its tree and draw the way home.',
    memories: [
      'An apple leaf stuck to his nose all the way home. I traced it here.',
      'Mochi stopped at the turn before I did. He remembers our route.',
      'I can draw this path without looking. Mochi still finds something new.',
    ],
    coins: 16,
    xp: 10,
  },
  bell: {
    title: 'Before the milk cart',
    summary:
      'A copper bell rings before the milk cart appears. Maya offered to help with the first neighborhood round.',
    memories: [
      'The bell was softer up close. I could hear the milk sloshing in the pail.',
      'I recognized half the customers before they said hello.',
      'They saved me the bell from the old cart. It rings on my satchel now.',
    ],
    coins: 20,
    xp: 10,
  },
  wheel: {
    title: 'A place at the cheese table',
    summary:
      'There is room at the cheesemakers’ table for one small wheel. Maya promises to bring it herself.',
    memories: [
      'I was nervous until someone asked for a second slice.',
      'I remembered to turn the wheel this time. The rind came out just right.',
      'They left a place card beside the cutting board. It had my name on it.',
    ],
    coins: 30,
    xp: 14,
  },
  lantern: {
    title: 'The last lantern',
    summary:
      'A neighbor has set one lantern aside. Maya can help finish the errands and hang it before everyone gathers.',
    memories: [
      'I tied the last lantern low enough for the littlest neighbor to reach.',
      'We lingered after the last song. Nobody hurried to take the lanterns down.',
      'They handed me the lantern string before I even asked.',
    ],
    coins: 20,
    xp: 10,
  },
  compass: {
    title: 'A map for the ferry',
    summary:
      'Someone left a blank corner on the ferry map. Maya asked Mochi to help her fill it in.',
    memories: [
      'I marked the place where the river first comes into view.',
      'I added a crooked arrow for the shortcut the cart drivers use.',
      'The ferryman pointed someone to my drawing. It got them home.',
    ],
    coins: 20,
    xp: 12,
  },
} satisfies Record<
  KeepsakeId,
  {
    title: string;
    summary: string;
    memories: string[];
    coins: number;
    xp: number;
  }
>;

export function emptyJournal(): MayaJournalState {
  return {
    completed: 0,
    attempts: 0,
    ranks: { wheat: 0, leaf: 0, bell: 0, wheel: 0, lantern: 0, compass: 0 },
    wearing: null,
    active: null,
  };
}

function sitesFor(districts: District[]) {
  const sites: Record<Good, number[]> = {
    wheat: [],
    apples: [],
    bread: [],
    milk: [],
    cheese: [],
  };
  for (const d of districts) {
    const local = new Set(
      d.plots.flatMap((p) => (p ? [BUILDINGS[p.kind].good] : [])),
    );
    for (const good of local) sites[good].push(d.id);
  }
  return sites;
}
function alternatives(town: Town): Plan[] {
  const sites = sitesFor(town.districts),
    chapter = town.journal.completed;
  const any = town.districts.map((d) => d.id);
  const productive = any.filter((id) =>
    town.districts[id].plots.some(
      (p) =>
        p &&
        (p.kind === 'field' ||
          p.kind === 'orchard' ||
          p.kind === 'dairy' ||
          (p.kind === 'bakery' && sites.wheat.length) ||
          (p.kind === 'creamery' && sites.milk.length)),
    ),
  );
  const plans: Plan[] = [];
  function offer(theme: KeepsakeId, froms: number[], tos: number[]) {
    if (!froms.length || !tos.length) return;
    const seen = town.journal.ranks[theme];
    const from = froms[(chapter + seen) % froms.length];
    const others = tos.filter((id) => id !== from);
    const destinations = others.length ? others : tos;
    const to =
      destinations[(Math.floor(chapter / 2) + seen) % destinations.length];
    plans.push(
      theme === 'wheat'
        ? { theme, from, to, personalDelivery: true }
        : { theme, from, to },
    );
  }
  offer('wheat', sites.wheat, sites.bread);
  offer('leaf', sites.apples, sites.apples);
  offer('bell', sites.milk, any);
  offer('wheel', sites.milk, sites.cheese);
  offer('lantern', any, productive.length ? productive : any);
  offer('compass', any, any);
  const first = chapter % plans.length;
  const offset = 1 + (Math.floor(chapter / plans.length) % (plans.length - 1));
  return [plans[first], plans[(first + offset) % plans.length]];
}

function steps(plan: Plan, rank: number): MayaJournalStep[] {
  const { from, to } = plan;
  const collect = (
    district: number,
    good: Good,
    label: string,
    detail: string,
  ): MayaJournalStep => ({ kind: 'collect', district, good, label, detail });
  const deliver = (district: number): MayaJournalStep => ({
    kind: 'deliver',
    district,
    label: 'Fill a resident’s order',
    detail: 'Open the Village board here and deliver any resident request.',
  });
  const gather = (district: number): MayaJournalStep => ({
    kind: 'gather',
    district,
    label: 'Host a neighborhood gathering',
    detail: 'Meet at the village green. Local work gets the gathering ready.',
  });
  const scent = (district: number): MayaJournalStep => ({
    kind: 'scent',
    district,
    label: 'Follow Mochi’s scent',
    detail: 'Read the clue, then take Mochi to the place it describes.',
  });
  const base = firstVisit();
  // An established friendship changes what Maya is invited to do next.
  // Every outing still draws only from this pair's proven local facilities.
  const visit = rank % 3;
  if (!visit) return base;
  switch (plan.theme) {
    case 'wheat': {
      const route =
        visit === 1 ? [base[1], gather(to)] : [deliver(from), base[0], base[1]];
      // Keep the original step count of a follow-up already underway in an older save.
      return plan.personalDelivery ? [...route, base[2]] : route;
    }
    case 'leaf':
      return visit === 1
        ? [scent(from), base[0], deliver(from)]
        : [base[0], gather(from)];
    case 'bell':
      return visit === 1
        ? [base[0], scent(from)]
        : [deliver(to), base[0], gather(from)];
    case 'wheel':
      return visit === 1
        ? [base[1], deliver(to)]
        : [deliver(from), base[0], base[1]];
    case 'lantern':
      return visit === 1
        ? [gather(to), scent(to)]
        : [scent(from), deliver(from), gather(to)];
    case 'compass':
      return visit === 1
        ? [scent(from), deliver(to)]
        : [deliver(to), scent(from), deliver(from)];
  }
  function firstVisit() {
    switch (plan.theme) {
      case 'wheat':
        return [
          collect(
            from,
            'wheat',
            'Gather wheat for Bea',
            'Collect a ripe batch from a wheat field.',
          ),
          collect(
            to,
            'bread',
            'Bake the crooked loaf',
            'Start the bakery with wheat, then collect its finished bread.',
          ),
          {
            kind: 'handoff',
            district: to,
            good: 'bread',
            label: 'Bring a loaf to Bea',
            detail:
              'Meet Bea at the market and give her one loaf from your pantry.',
          } satisfies MayaJournalStep,
        ];
      case 'leaf':
        return [
          collect(
            from,
            'apples',
            'Find the windfall tree',
            'Collect a ripe apple harvest and sketch a leaf.',
          ),
          scent(from),
        ];
      case 'bell':
        return [
          collect(
            from,
            'milk',
            'Help with the morning milk',
            'Collect a batch from the dairy.',
          ),
          deliver(to),
        ];
      case 'wheel':
        return [
          collect(
            from,
            'milk',
            'Carry milk to the makers',
            'Collect milk from the dairy.',
          ),
          collect(
            to,
            'cheese',
            'Finish a first wheel',
            'Start the creamery with milk, then collect the finished cheese.',
          ),
          gather(to),
        ];
      case 'lantern':
        return [deliver(from), gather(to)];
      case 'compass':
        return [deliver(from), scent(to), deliver(to)];
    }
  }
}
const followups: Record<
  KeepsakeId,
  readonly [readonly [string, string], readonly [string, string]]
> = {
  wheat: [
    [
      'Bread on the green',
      'Bea brought a longer table out to the green. Maya can bake the first loaf for the neighbors sitting down together.',
    ],
    [
      'A recipe in the margin',
      'Maya has a recipe of her own now. There’s time for an errand before she visits the field and puts it in the oven.',
    ],
  ],
  leaf: [
    [
      'Leaf by leaf',
      'Maya remembers the path this time. She and Mochi can bring home an apple and share the story on a delivery.',
    ],
    [
      'Under the old tree',
      'Maya would like the neighbors to see the tree that started her notebook. A fresh picking will make a good invitation.',
    ],
  ],
  bell: [
    [
      'Following the cart',
      'Mochi knows the morning bell. Maya has promised him a walk after she helps with the milk.',
    ],
    [
      'An extra place',
      'The cart driver put an extra cup on the table. Maya wants to finish an errand and take fresh milk to the gathering.',
    ],
  ],
  wheel: [
    [
      'The second wheel',
      'A neighbor asked for another wheel after the fair. Maya can finish it at the creamery before the delivery round.',
    ],
    [
      'A name on the board',
      'The makers have put Maya in charge of the next wheel. First she needs to finish an errand, then bring the milk herself.',
    ],
  ],
  lantern: [
    [
      'After the music',
      'Maya wants to hear how the village sounds when a gathering ends. Mochi is coming along for the walk home.',
    ],
    [
      'By lantern light',
      'Maya has learned the way between the houses. She and Mochi can walk it before the errands and the evening gathering.',
    ],
  ],
  compass: [
    [
      'The return route',
      'Maya turns her drawing around to see how the path looks on the way home. Mochi will lead before the deliveries.',
    ],
    [
      'Arrows in the margin',
      'Maya drew the route in both directions. Taking two delivery rounds with a walk between them will test her arrows.',
    ],
  ],
};

function offerId(chapter: number, p: Plan) {
  return `${chapter + 1}-${p.theme}-${p.from}-${p.to}`;
}
function activeId(state: MayaJournalState) {
  return state.active
    ? `${offerId(state.completed, state.active.plan)}@${state.active.attempt}`
    : '';
}
function describe(town: Town, p: Plan, id: string) {
  const story = stories[p.theme],
    rank = town.journal.ranks[p.theme];
  const followup = followups[p.theme][(rank % 3) - 1];
  return {
    id,
    title: followup?.[0] ?? story.title,
    summary: followup?.[1] ?? story.summary,
    ending: story.memories[rank % story.memories.length],
    district: p.from,
    keepsake: p.theme,
    coins: story.coins,
    xp: story.xp,
    steps: steps(p, rank),
  };
}
export type MayaOuting = ReturnType<typeof describe>;
export function currentScentDistrict(town: Town): number | undefined {
  const active = town.journal.active;
  if (!active) return;
  const step = steps(active.plan, town.journal.ranks[active.plan.theme])[
    active.step
  ];
  return step?.kind === 'scent' ? step.district : undefined;
}

export function getMayaJournal(town: Town) {
  const s = town.journal;
  const outing = s.active ? describe(town, s.active.plan, activeId(s)) : null;
  return {
    completed: s.completed,
    ferry: s.ferry,
    wearing: s.wearing,
    keepsakes: keys.map((id) => ({
      id,
      ...KEEPSAKES[id],
      count: s.ranks[id],
      memory: s.ranks[id] ? stories[id].memories[(s.ranks[id] - 1) % 3] : null,
      pages: stories[id].memories
        .slice(0, Math.min(s.ranks[id], 3))
        .map((quote, index) => ({
          title: index ? followups[id][index - 1][0] : stories[id].title,
          quote,
        })),
    })),
    offers: outing
      ? []
      : alternatives(town).map((p) =>
          describe(town, p, offerId(s.completed, p)),
        ),
    active:
      outing && s.active
        ? {
            outing,
            stepIndex: s.active.step,
            ready: s.active.step === outing.steps.length,
          }
        : null,
  };
}

interface JournalResult {
  ok: boolean;
  message: string;
  town: Town;
}
export function journalAction(
  town: Town,
  action: JournalAction,
): JournalResult {
  const state = town.journal;
  const fail = (message: string) => ({ ok: false, town, message });
  const update = (
    journal: MayaJournalState,
    message: string,
    coins = 0,
    xp = 0,
  ) => ({
    ok: true,
    message,
    town: {
      ...town,
      journal,
      coins: town.coins + coins,
      xp: town.xp + xp,
      revision: town.revision + 1,
    },
  });
  if (action.type === 'chartLanding') {
    if (
      state.ferry !== 'invited' ||
      (action.mark !== 'ring' && action.mark !== 'tide')
    )
      return fail('Check Iona’s ferry page in Maya’s journal.');
    return update(
      { ...state, ferry: action.mark },
      'Maya saved the landing chart.',
    );
  }
  if (action.type === 'wearKeepsake') {
    if (
      action.id !== null &&
      (!Object.hasOwn(KEEPSAKES, action.id) || !state.ranks[action.id])
    )
      return fail('Earn that keepsake on an outing first.');
    if (state.wearing === action.id)
      return { ok: true, town, message: 'Maya’s satchel is ready.' };
    return update(
      { ...state, wearing: action.id },
      action.id
        ? `Maya is wearing the ${KEEPSAKES[action.id].name.toLowerCase()}.`
        : 'Maya tucked the keepsake away.',
    );
  }
  if (action.type === 'startOuting') {
    if (state.active) return fail('Finish or leave the current outing first.');
    const plan = alternatives(town).find(
      (p) => offerId(state.completed, p) === action.id,
    );
    if (!plan)
      return fail(
        'The available outings have changed. Look at Maya’s journal again.',
      );
    const attempt = state.attempts + 1;
    return update(
      { ...state, attempts: attempt, active: { plan, attempt, step: 0 } },
      `Started “${describe(town, plan, action.id).title}”.`,
    );
  }
  if (!state.active || activeId(state) !== action.id)
    return fail('This outing has already changed.');
  const plan = state.active.plan;
  if (action.type === 'abandonOuting')
    return update(
      { ...state, active: null },
      'Maya tucked the unfinished page away.',
    );
  const itinerary = steps(plan, state.ranks[plan.theme]);
  if (action.type === 'deliverOuting') {
    const step = itinerary[state.active.step];
    if (step?.kind !== 'handoff' || !step.good)
      return fail('This outing has no parcel ready for Bea.');
    if (
      action.district !== step.district ||
      town.activeDistrict !== step.district
    )
      return fail('Visit Bea at the market in the outing district.');
    if (town.inventory[step.good] < 1)
      return fail('Collect a loaf from the bakery for Bea.');
    const delivery = update(
      { ...state, active: { ...state.active, step: state.active.step + 1 } },
      'Delivered a loaf to Bea! Maya’s journal page is ready to save.',
    );
    delivery.town.inventory = {
      ...town.inventory,
      [step.good]: town.inventory[step.good] - 1,
    };
    return delivery;
  }
  if (state.active.step !== itinerary.length)
    return fail('Finish the steps in this outing first.');
  const theme = plan.theme,
    story = stories[theme],
    first = !state.completed;
  return update(
    {
      ...state,
      active: null,
      completed: state.completed + 1,
      ranks: { ...state.ranks, [theme]: state.ranks[theme] + 1 },
      wearing: first ? theme : state.wearing,
    },
    `Maya saved a page. ${KEEPSAKES[theme].name} · +${story.coins} coins · +${story.xp} XP.`,
    story.coins,
    story.xp,
  );
}

export function progressOuting(
  before: Town,
  result: JournalResult,
  action: TownAction,
) {
  const active = before.journal.active;
  if (
    !active ||
    !result.ok ||
    result.town === before ||
    !['collect', 'deliver', 'hostGathering', 'sniffTrail'].includes(action.type)
  )
    return;
  const itinerary = steps(active.plan, before.journal.ranks[active.plan.theme]);
  const step = itinerary[active.step];
  if (!step) return;
  const district =
    'district' in action
      ? (action.district ?? before.activeDistrict)
      : before.activeDistrict;
  let matches = false;
  if (district === step.district) {
    if (step.kind === 'collect' && action.type === 'collect') {
      const plot = before.districts[district].plots[action.plot];
      matches = !!plot && BUILDINGS[plot.kind].good === step.good;
    } else if (step.kind === 'deliver') matches = action.type === 'deliver';
    else if (step.kind === 'gather') matches = action.type === 'hostGathering';
    else if (step.kind === 'scent') matches = action.type === 'sniffTrail';
  }
  if (!matches) return;
  const next = active.step + 1;
  result.town.journal = {
    ...result.town.journal,
    active: { ...active, step: next },
  };
  result.message +=
    next === itinerary.length
      ? ' Maya’s journal page is ready to save.'
      : ` Journal step ${next} of ${itinerary.length} complete.`;
}

const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isKey = (v: unknown): v is KeepsakeId =>
  typeof v === 'string' && Object.hasOwn(KEEPSAKES, v);
export function validJournal(value: unknown, districts: District[]) {
  if (
    !object(value) ||
    (value.ferry !== undefined &&
      value.ferry !== 'invited' &&
      value.ferry !== 'ring' &&
      value.ferry !== 'tide') ||
    !count(value.completed) ||
    !count(value.attempts) ||
    value.attempts < value.completed ||
    !object(value.ranks)
  )
    return false;
  const ranks = value.ranks;
  if (
    Object.keys(ranks).length !== keys.length ||
    !keys.every((k) => count(ranks[k])) ||
    keys.reduce((n, k) => n + (ranks[k] as number), 0) !== value.completed
  )
    return false;
  if (
    value.wearing !== null &&
    (!isKey(value.wearing) || !ranks[value.wearing])
  )
    return false;
  if (value.active === null) return true;
  const active = value.active;
  if (
    !object(active) ||
    !object(active.plan) ||
    !count(active.attempt) ||
    active.attempt !== value.attempts ||
    active.attempt <= value.completed ||
    !count(active.step)
  )
    return false;
  const p = active.plan;
  if (
    !isKey(p.theme) ||
    (p.personalDelivery !== undefined &&
      (p.theme !== 'wheat' || p.personalDelivery !== true)) ||
    !count(p.from) ||
    !districts[p.from] ||
    !count(p.to) ||
    !districts[p.to]
  )
    return false;
  const itinerary = steps(
    {
      theme: p.theme,
      from: p.from,
      to: p.to,
      personalDelivery: p.personalDelivery as true | undefined,
    },
    ranks[p.theme] as number,
  );
  return (
    active.step <= itinerary.length &&
    itinerary
      .slice(active.step)
      .every(
        (s) =>
          !s.good ||
          districts[s.district].plots.some(
            (plot) => plot && BUILDINGS[plot.kind].good === s.good,
          ),
      )
  );
}
