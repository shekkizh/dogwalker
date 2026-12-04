import {
  BUILDINGS,
  type District,
  type Good,
  type Town,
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

export const outingSeries = {
  wheat: {
    titles: [
      'The crooked loaf',
      'Bread on the green',
      'A recipe in the margin',
    ],
    coins: 24,
    xp: 10,
  },
  leaf: {
    titles: ['Mochi and the windfall', 'Leaf by leaf', 'Under the old tree'],
    coins: 16,
    xp: 10,
  },
  bell: {
    titles: ['Before the milk cart', 'Following the cart', 'An extra place'],
    coins: 20,
    xp: 10,
  },
  wheel: {
    titles: [
      'A place at the cheese table',
      'The second wheel',
      'A name on the board',
    ],
    coins: 30,
    xp: 14,
  },
  lantern: {
    titles: ['The last lantern', 'After the music', 'By lantern light'],
    coins: 20,
    xp: 10,
  },
  compass: {
    titles: ['A map for the ferry', 'The return route', 'Arrows in the margin'],
    coins: 20,
    xp: 12,
  },
} satisfies Record<
  KeepsakeId,
  { titles: [string, string, string]; coins: number; xp: number }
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
export function alternatives(town: Town): Plan[] {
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

export function steps(plan: Plan, rank: number): MayaJournalStep[] {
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
export function offerId(chapter: number, p: Plan) {
  return `${chapter + 1}-${p.theme}-${p.from}-${p.to}`;
}
export function activeId(state: MayaJournalState) {
  return state.active
    ? `${offerId(state.completed, state.active.plan)}@${state.active.attempt}`
    : '';
}
export function outingRoute(town: Town, p: Plan, id: string) {
  const story = outingSeries[p.theme],
    rank = town.journal.ranks[p.theme];
  return {
    id,
    title: story.titles[rank % story.titles.length],
    district: p.from,
    keepsake: p.theme,
    coins: story.coins,
    xp: story.xp,
    steps: steps(p, rank),
  };
}
export type OutingRoute = ReturnType<typeof outingRoute>;
export function currentScentDistrict(town: Town): number | undefined {
  const active = town.journal.active;
  if (!active) return;
  const step = steps(active.plan, town.journal.ranks[active.plan.theme])[
    active.step
  ];
  return step?.kind === 'scent' ? step.district : undefined;
}

export function getJournalRoutes(town: Town, includeOffers: boolean) {
  const state = town.journal;
  const outing = state.active
    ? outingRoute(town, state.active.plan, activeId(state))
    : null;
  return {
    active:
      outing && state.active
        ? {
            outing,
            stepIndex: state.active.step,
            ready: state.active.step === outing.steps.length,
          }
        : null,
    offers:
      includeOffers && !outing
        ? alternatives(town).map((plan) =>
            outingRoute(town, plan, offerId(state.completed, plan)),
          )
        : [],
  };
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
