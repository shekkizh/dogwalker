import type { Basket, Town } from './town-state.ts';
import {
  BELLS,
  DIRECTIVES,
  MANDATES_PER_GRANT,
  PROGRAMS,
  advanceReason,
  category,
  dailyRequests,
  dispatch,
  hireReason,
  middayRequest,
  openJob,
  outlook,
  rank,
  readyForOffice,
  shiftFor,
  stormAffects,
  type CrewAction,
} from './crew.ts';
import {
  HIRES,
  PEOPLE,
  REQUESTS,
  WORKERS,
  type Request,
  type ShiftJob,
} from './crew-requests.ts';

type Change = { message: string; patch?: Partial<Town> };

function advance(town: Town): Change {
  const original = town.crew;
  if (original.bell === BELLS) {
    const reason = advanceReason(original);
    if (reason) return { message: reason };
    const day = original.day + 1;
    const dayRank = rank(original);
    const priority = original.term.priority;
    const regional = priority !== null && original.term[priority] > 0;
    const crew = {
      ...original,
      day,
      dayRank,
      bell: 0,
      directive: null,
      timetable: true,
      term: { ...original.term, posted: priority, regional },
      jobs: dailyRequests(
        original.seed,
        day,
        dayRank,
        true,
        priority,
        regional,
      ).map(openJob),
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
        if (
          category(job.kind) === 'council' &&
          (job.worker !== 'maya' || !crew.timetable)
        )
          crew.councilJobs++;
        if (category(job.kind) === 'mandate') {
          crew.mandates++;
          const priority = crew.term.posted;
          if (priority && priority === crew.term.priority) {
            const progress = crew.term.progress + 1;
            if (progress === MANDATES_PER_GRANT) {
              crew.term = {
                ...crew.term,
                priority: null,
                progress: 0,
                [priority]: crew.term[priority] + 1,
              };
              notices.push(
                `${PROGRAMS[priority].name} grant secured. ${PROGRAMS[priority].benefit}`,
              );
            } else crew.term = { ...crew.term, progress };
          }
        }
        notices.push(
          `${PEOPLE[job.worker!].name} finished “${request.title}” (+${request.coins} coins).`,
        );
        return { ...job, status: 'done', remaining };
      }
    }
    if (
      job.worker &&
      crew.bell === shiftFor(original, job.worker)[1] &&
      crew.bell < request.due
    ) {
      notices.push(
        `${PEOPLE[job.worker].name} had to leave “${request.title}” at the end of the shift.`,
      );
      return { ...job, status: 'missed', remaining: 0 };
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
    case 'chooseCrewPriority':
      if (
        !crew.mayor ||
        crew.term.priority ||
        !Object.hasOwn(PROGRAMS, action.priority)
      )
        return { message: 'There is no open council term to sign.' };
      return {
        message: `${PROGRAMS[action.priority].name} requests start tomorrow.`,
        patch: {
          crew: { ...crew, term: { ...crew.term, priority: action.priority } },
        },
      };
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
      for (const [good, quantity] of Object.entries(
        choice.benefitId === 'pantry' ? {} : (request.stock ?? {}),
      ) as [keyof Basket, number][])
        inventory[good] -= quantity;
      const jobs = crew.jobs.slice();
      jobs[action.job] = {
        ...job,
        worker: action.worker,
        remaining: choice.work,
        ...(choice.benefitId ? { benefit: choice.benefitId } : {}),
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
