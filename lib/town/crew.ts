import type { Basket, Town, TownAction } from './simulation.ts';
import type { CommonsState } from './commons.ts';

import { getCivicProject } from './civic.ts';
import {
  HIRES,
  WORKERS,
  PEOPLE,
  REQUESTS,
  ROUTES,
  GARDEN,
  KITCHEN,
  COUNCIL,
  MANDATES,
  type WorkerId,
  type HireId,
  type Request,
  type RequestId,
  type ShiftJob,
} from './crew-requests.ts';
export type { WorkerId, HireId } from './crew-requests.ts';

type Directive = 'shelter' | 'stipend';
type CrewDispatch = {
  worker: WorkerId;
  job: number;
  day: number;
  bell: number;
};
export type CrewAction =
  | { type: 'hireCrew'; worker: HireId }
  | ({ type: 'assignCrew' } & CrewDispatch)
  | ({ type: 'releaseCrew' } & CrewDispatch)
  | { type: 'advanceCrew'; day: number; bell: number }
  | { type: 'takeOffice' }
  | { type: 'issueDirective'; day: number; directive: Directive };

const BELLS = 5;
const MANDATES_PER_GRANT = 3;
const HIRE_TRUST = [2, 5, 9];
const OFFICE_TRUST = 16;
const OFFICE_COUNCIL_JOBS = 3;

export interface CrewState {
  seed: number;
  day: number;
  bell: number;
  dayRank: number;
  hired: HireId[];
  trust: number;
  councilJobs: number;
  mayor: boolean;
  mandates: number;
  directive: Directive | null;
  jobs: ShiftJob[];
  bulletin: string;
}

function roll(seed: number, day: number, stream: number) {
  // Separate streams keep the forecast and posted notices stable across saves
  // and across different assignments within the same day.
  let mixed = seed ^ Math.imul(day, 0x9e3779b1) ^ Math.imul(stream, 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x7feb352d);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

function outlook(seed: number, day: number) {
  const system = roll(seed, day, 4) % 3;
  const arrives = roll(seed, day, 5) % 4 !== 0;
  const forecast = [
    'The sky should stay clear through noon.',
    'Rain clouds upstream. Outdoor work may stop from noon to 2 pm.',
    'Wind off the river. Outdoor routes may close from noon to 2 pm.',
  ][system];
  const weather = arrives
    ? (['Clear skies', 'Downpour', 'High winds'] as const)[system]
    : 'Clear skies';
  return { forecast, weather };
}

function dailyRequests(seed: number, day: number, rank: number) {
  const pick = (items: readonly RequestId[], stream: number) =>
    items[roll(seed, day, stream) % items.length];
  const kinds = [
    day === 1 ? ('mochi' as const) : pick(ROUTES, 1),
    pick(GARDEN, 2),
    pick(KITCHEN, 3),
  ];
  if (rank >= 1) kinds.push(pick(COUNCIL, 6));
  if (rank >= 2) kinds.push(pick(MANDATES, 7));
  return kinds;
}

function middayRequest(seed: number, day: number): RequestId {
  const { weather } = outlook(seed, day);
  if (weather === 'Downpour') return 'shelter';
  if (weather === 'High winds') return 'ropes';
  return roll(seed, day, 8) % 2 ? 'basket' : 'chairs';
}

function category(kind: RequestId) {
  if ((COUNCIL as readonly RequestId[]).includes(kind)) return 'council';
  if ((MANDATES as readonly RequestId[]).includes(kind)) return 'mandate';
  return 'neighbor';
}

function openJob(kind: RequestId): ShiftJob {
  return { kind, status: 'open', remaining: 0, worker: null };
}

export function emptyCrew(seed: number): CrewState {
  const firstSeed = seed >>> 0;
  return {
    seed: firstSeed,
    day: 1,
    bell: 0,
    dayRank: 0,
    hired: [],
    trust: 0,
    councilJobs: 0,
    mayor: false,
    mandates: 0,
    directive: null,
    jobs: dailyRequests(firstSeed, 1, 0).map(openJob),
    bulletin: 'Hazel has pinned the first requests to the board in Riverbend.',
  };
}

function rank(crew: CrewState) {
  return crew.mayor ? 2 : crew.hired.length >= 2 ? 1 : 0;
}

function readyForOffice(crew: CrewState) {
  return (
    !crew.mayor &&
    crew.hired.length >= 2 &&
    crew.trust >= OFFICE_TRUST &&
    crew.councilJobs >= OFFICE_COUNCIL_JOBS
  );
}

export function civicGrantDue(before: CrewState, after: CrewState) {
  return (
    after.mandates > before.mandates &&
    after.mandates % MANDATES_PER_GRANT === 0
  );
}

function greenMemories(green: CommonsState) {
  return green && typeof green === 'object'
    ? green.memories.filter(Boolean).length
    : 0;
}

function hiringProgress(town: Town) {
  const memories = greenMemories(town.districts[0].commons);
  const note = memories
    ? ` · ${memories} ${memories === 1 ? 'memory' : 'memories'} from the green`
    : '';
  return { total: town.crew.trust + memories, note };
}

function milestone(town: Town) {
  const crew = town.crew;
  if (crew.mayor)
    return `${getCivicProject(town, 0).title} grant · ${crew.mandates % MANDATES_PER_GRANT}/${MANDATES_PER_GRANT} mandates`;
  if (crew.hired.length < 2) {
    const needed = HIRE_TRUST[crew.hired.length];
    const { total, note } = hiringProgress(town);
    if (total < needed)
      return `Neighbors helped · ${total}/${needed} for ${crew.hired.length ? 'a second hire' : 'the first hire'}${note}`;
    return crew.hired.length
      ? `Hire a second neighbor to manage the town crew${note}.`
      : `The neighbors are ready to join Maya${note}.`;
  }
  return readyForOffice(crew)
    ? 'The council has invited Maya to take office.'
    : `Mayoral nomination · ${Math.min(crew.trust, OFFICE_TRUST)}/${OFFICE_TRUST} neighbors helped · ${Math.min(crew.councilJobs, OFFICE_COUNCIL_JOBS)}/${OFFICE_COUNCIL_JOBS} council requests`;
}

function hireReason(town: Town, worker: WorkerId): string | null {
  if (worker === 'maya' || town.crew.hired.includes(worker))
    return 'On the crew';
  const needed = HIRE_TRUST[town.crew.hired.length];
  const { total, note } = hiringProgress(town);
  const missing = needed - total;
  if (missing > 0)
    return `Help ${missing} more ${missing === 1 ? 'neighbor' : 'neighbors'}${note}`;
  if (town.coins < PEOPLE[worker].hireCost)
    return `Needs ${PEOPLE[worker].hireCost} coins`;
  return null;
}

const FIELD_ACTIONS = new Set<TownAction['type']>([
  'build',
  'collect',
  'produce',
  'upgrade',
  'deliver',
  'sell',
  'expand',
  'visit',
  'sniffTrail',
  'deliverOuting',
  'stockCommons',
  'joinCommons',
  'openCommons',
  'visitCommons',
  'hostGathering',
  'fundProject',
  'commissionWork',
  'dispatchCharter',
  'takeOffice',
]);

export function mayaReservedFor(town: Town, action: TownAction): string | null {
  if (
    !FIELD_ACTIONS.has(action.type) &&
    !(action.type === 'assignCrew' && action.worker === 'maya')
  )
    return null;
  const job = town.crew.jobs.find(
    (j) => j.status === 'working' && j.worker === 'maya',
  );
  return job ? REQUESTS[job.kind].title : null;
}

function stormAffects(crew: CrewState, req: Request) {
  if (!req.outdoor || crew.directive === 'shelter') return false;
  const weather = outlook(crew.seed, crew.day).weather;
  return (
    weather === 'Downpour' ||
    (weather === 'High winds' && req.skill === 'routes')
  );
}

function dispatch(town: Town, job: ShiftJob, worker: WorkerId) {
  const person = PEOPLE[worker];
  const req: Request = REQUESTS[job.kind];
  const crew = town.crew;
  const work = Math.max(1, req.work - Number(req.skill === person.skill));
  const duration = work + Number(crew.bell === 2 && stormAffects(crew, req));
  const wage = crew.directive === 'stipend' ? 0 : person.wage;
  let reason: string | null = null;
  if (worker !== 'maya' && !crew.hired.includes(worker)) reason = 'Hire first';
  else if (worker === 'maya' && town.activeDistrict !== 0)
    reason = 'Visit Riverbend';
  else if (job.status !== 'open') reason = 'Request already taken or closed';
  else if (
    crew.jobs.some(
      (other) => other.status === 'working' && other.worker === worker,
    )
  )
    reason = 'Already working';
  else if (crew.bell + duration > req.due) reason = 'Cannot reach the deadline';
  else if (town.coins < wage) reason = `Needs ${wage} coins`;
  else if (req.stock) {
    for (const [good, quantity] of Object.entries(req.stock) as [
      keyof Basket,
      number,
    ][]) {
      if (town.inventory[good] < quantity) {
        reason = `Needs ${quantity} ${good}`;
        break;
      }
    }
  }
  return { worker, duration, work, wage, reason };
}

const DIRECTIVES = {
  shelter: {
    name: 'Open covered routes',
    detail: 'Keep all outdoor work moving through the noon weather.',
  },
  stipend: {
    name: 'Fund crew wages',
    detail: 'The council covers wages on new assignments today.',
  },
};

export function getCrewBoard(town: Town) {
  const crew = town.crew;
  const sky = outlook(crew.seed, crew.day);
  const workers = WORKERS.map((id) => {
    const job = crew.jobs.find(
      (j) => j.worker === id && j.status === 'working',
    );
    return {
      ...PEOPLE[id],
      id,
      hired: id === 'maya' || crew.hired.includes(id),
      hireReason: hireReason(town, id),
      assignment: job ? REQUESTS[job.kind].title : null,
    };
  });
  const jobs = crew.jobs.map((job, id) => {
    const req: Request = REQUESTS[job.kind];
    return {
      ...req,
      stock: req.stock ?? {},
      ...job,
      id,
      category: category(job.kind),
      weatherHold: crew.bell === 2 && stormAffects(crew, req),
      options: workers
        .filter((w) => w.hired)
        .map((w) => dispatch(town, job, w.id)),
    };
  });
  const directives = crew.mayor
    ? (Object.keys(DIRECTIVES) as Directive[]).map((id) => ({
        id,
        ...DIRECTIVES[id],
        selected: crew.directive === id,
        reason: crew.directive
          ? 'Today’s directive is signed'
          : crew.bell === BELLS
            ? 'The day is over'
            : null,
      }))
    : [];
  return {
    day: crew.day,
    bell: crew.bell,
    bells: BELLS,
    role: crew.mayor
      ? 'Mayor'
      : crew.hired.length >= 2
        ? 'Town manager'
        : crew.hired.length
          ? 'Crew lead'
          : 'Dog walker',
    trust: crew.trust,
    forecast:
      crew.bell < 2
        ? sky.forecast
        : crew.bell > 2
          ? 'Clear weather through closing.'
          : sky.weather === 'Downpour'
            ? 'Heavy rain until 2 pm. Exposed outdoor jobs must wait.'
            : sky.weather === 'High winds'
              ? 'Strong winds until 2 pm. Exposed ferry and walking routes must wait.'
              : 'The noon sky is clear. All routes are open.',
    weather: crew.bell === 2 ? sky.weather : 'Clear skies',
    bulletin: crew.bulletin,
    nextMilestone: milestone(town),
    canTakeOffice: readyForOffice(crew),
    workers,
    jobs,
    directives,
  };
}

type Change = { message: string; patch?: Partial<Town> };

function advance(town: Town): Change {
  const original = town.crew;
  if (original.bell === BELLS) {
    const day = original.day + 1;
    const dayRank = rank(original);
    const crew = {
      ...original,
      day,
      dayRank,
      bell: 0,
      directive: null,
      jobs: dailyRequests(original.seed, day, dayRank).map(openJob),
      bulletin: 'Fresh requests are up on the Riverbend board.',
    };
    return { message: `Day ${day} in Riverbend.`, patch: { crew } };
  }
  const crew = { ...original, bell: original.bell + 1 };
  let earnings = 0;
  let experience = 0;
  const notices: string[] = [];
  const jobs = original.jobs.map((job): ShiftJob => {
    if (job.status !== 'open' && job.status !== 'working') return job;
    const request: Request = REQUESTS[job.kind];
    let remaining = job.remaining;
    if (job.status === 'working') {
      if (original.bell === 2 && stormAffects(original, request))
        notices.push(`The weather held up “${request.title}”.`);
      else remaining--;
      if (!remaining) {
        earnings += request.coins;
        experience += 3;
        crew.trust++;
        if (category(job.kind) === 'council') crew.councilJobs++;
        if (category(job.kind) === 'mandate') crew.mandates++;
        notices.push(
          `${PEOPLE[job.worker!].name} finished “${request.title}” (+${request.coins} coins).`,
        );
        return { ...job, status: 'done', remaining };
      }
    }
    if (crew.bell >= request.due) {
      notices.push(`Window closed for “${request.title}”.`);
      return { ...job, status: 'missed', remaining: 0 };
    }
    return { ...job, remaining };
  });
  if (crew.bell === 2) {
    const kind = middayRequest(crew.seed, crew.day);
    jobs.push(openJob(kind));
    const weather = outlook(crew.seed, crew.day).weather;
    const update =
      weather === 'Downpour'
        ? 'Rain is pouring down.'
        : weather === 'High winds'
          ? 'The river wind has picked up.'
          : 'The sky is clear.';
    notices.push(
      `${update} A new request came in for “${REQUESTS[kind].title}”.`,
    );
  }
  if (!notices.length)
    notices.push(
      crew.bell === BELLS
        ? 'The board is closed for the evening.'
        : 'The bell rang in Riverbend.',
    );
  crew.jobs = jobs;
  crew.bulletin = notices.join(' ');
  return {
    message: crew.bulletin,
    patch: { crew, coins: town.coins + earnings, xp: town.xp + experience },
  };
}

export function changeCrew(town: Town, action: CrewAction): Change {
  const crew = town.crew;
  if (
    ('day' in action && action.day !== crew.day) ||
    ('bell' in action && action.bell !== crew.bell)
  )
    return { message: 'The bell has already rung. Check the current board.' };
  switch (action.type) {
    case 'hireCrew': {
      if (!HIRES.includes(action.worker))
        return { message: 'Choose a neighbor on the roster.' };
      const reason = hireReason(town, action.worker);
      if (reason) return { message: reason };
      return {
        message: `${PEOPLE[action.worker].name} joined Maya’s crew.`,
        patch: {
          crew: { ...crew, hired: [...crew.hired, action.worker] },
          coins: town.coins - PEOPLE[action.worker].hireCost,
        },
      };
    }
    case 'assignCrew': {
      if (
        !Number.isInteger(action.job) ||
        !crew.jobs[action.job] ||
        !WORKERS.includes(action.worker)
      )
        return { message: 'That request or worker is unavailable.' };
      const job = crew.jobs[action.job];
      const choice = dispatch(town, job, action.worker);
      if (choice.reason) return { message: choice.reason };
      const request: Request = REQUESTS[job.kind];
      const inventory = { ...town.inventory };
      for (const [good, quantity] of Object.entries(request.stock ?? {}) as [
        keyof Basket,
        number,
      ][])
        inventory[good] -= quantity;
      const jobs = crew.jobs.slice();
      jobs[action.job] = {
        ...job,
        worker: action.worker,
        remaining: choice.work,
        status: 'working',
      };
      return {
        message: `${PEOPLE[action.worker].name} took “${request.title}”.`,
        patch: {
          crew: { ...crew, jobs },
          inventory,
          coins: town.coins - choice.wage,
        },
      };
    }
    case 'releaseCrew': {
      const job = crew.jobs[action.job];
      if (
        !Number.isInteger(action.job) ||
        !job ||
        job.status !== 'working' ||
        job.worker !== action.worker
      )
        return { message: 'This worker is no longer on that request.' };
      const jobs = crew.jobs.slice();
      jobs[action.job] = { ...job, status: 'withdrawn', remaining: 0 };
      const message = `${PEOPLE[action.worker].name} withdrew from “${REQUESTS[job.kind].title}” and is available again.`;
      return { message, patch: { crew: { ...crew, jobs, bulletin: message } } };
    }
    case 'advanceCrew':
      return advance(town);
    case 'issueDirective':
      if (
        !crew.mayor ||
        crew.bell >= BELLS ||
        crew.directive ||
        !Object.hasOwn(DIRECTIVES, action.directive)
      )
        return { message: 'This council directive is unavailable.' };
      return {
        message: `${DIRECTIVES[action.directive].name} approved for today.`,
        patch: { crew: { ...crew, directive: action.directive } },
      };
    case 'takeOffice':
      if (!readyForOffice(crew))
        return { message: 'The council has not opened the nomination.' };
      return {
        message: 'The council welcomes Mayor Maya of Riverbend.',
        patch: { crew: { ...crew, mayor: true } },
      };
  }
}

function whole(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function validCrew(
  value: unknown,
  green: CommonsState,
): value is CrewState {
  if (typeof value !== 'object' || !value) return false;
  const c = value as CrewState;
  if (
    !whole(c.seed) ||
    c.seed > 0xffffffff ||
    !whole(c.day) ||
    !c.day ||
    !whole(c.bell) ||
    c.bell > BELLS ||
    !whole(c.trust) ||
    !whole(c.councilJobs) ||
    !whole(c.mandates) ||
    c.trust < c.councilJobs + c.mandates ||
    typeof c.mayor !== 'boolean' ||
    !Array.isArray(c.hired) ||
    !c.hired.every((id) => HIRES.includes(id)) ||
    new Set(c.hired).size !== c.hired.length ||
    (c.hired.length > 0 &&
      c.trust + greenMemories(green) < HIRE_TRUST[c.hired.length - 1]) ||
    ((c.councilJobs > 0 || c.mayor) && c.hired.length < 2) ||
    (c.mayor &&
      (c.trust < OFFICE_TRUST || c.councilJobs < OFFICE_COUNCIL_JOBS)) ||
    (!c.mayor && (c.mandates > 0 || c.directive !== null)) ||
    (c.directive !== null && !Object.hasOwn(DIRECTIVES, c.directive)) ||
    !whole(c.dayRank) ||
    c.dayRank > rank(c) ||
    !Array.isArray(c.jobs) ||
    typeof c.bulletin !== 'string' ||
    c.bulletin.length > 1200
  )
    return false;
  const kinds = dailyRequests(c.seed, c.day, c.dayRank);
  if (c.bell >= 2) kinds.push(middayRequest(c.seed, c.day));
  if (c.jobs.length !== kinds.length) return false;
  const occupied = new Set<WorkerId>();
  return c.jobs.every((j, index) => {
    if (!j || j.kind !== kinds[index] || !whole(j.remaining)) return false;
    const request = REQUESTS[j.kind];
    if (j.worker !== null && j.worker !== 'maya' && !c.hired.includes(j.worker))
      return false;
    switch (j.status) {
      case 'working':
        if (
          !j.worker ||
          occupied.has(j.worker) ||
          j.remaining < 1 ||
          j.remaining > request.work ||
          c.bell >= request.due
        )
          return false;
        occupied.add(j.worker);
        return true;
      case 'open':
        return j.worker === null && j.remaining === 0 && c.bell < request.due;
      case 'done':
        return j.worker !== null && c.bell > 0 && j.remaining === 0;
      case 'withdrawn':
        return j.worker !== null && j.remaining === 0;
      case 'missed':
        return j.remaining === 0 && c.bell >= request.due;
      default:
        return false;
    }
  });
}
