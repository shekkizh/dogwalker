import { getResidentRequest } from './resident-requests.ts';
import { BUILDINGS, type Town, type TownAction } from './town-state.ts';
import { getCommons } from './commons.ts';
import { getCrewBoard } from './crew.ts';
import type { HeroActivity } from './hero-route.ts';

export type HeroTarget =
  | { plot: number }
  | 'market'
  | 'civic'
  | 'gathering'
  | 'station'
  | 'works';
type Job = {
  target: HeroTarget;
  activity: HeroActivity;
  label: string;
  destination: string;
};

type Notice = ReturnType<typeof getCrewBoard>['jobs'][number];

export function crewSiteTarget(town: Town, site: Notice['site']): HeroTarget {
  if (site === 'field' || site === 'orchard' || site === 'bakery') {
    const plot = town.districts[0].plots.findIndex((p) => p?.kind === site);
    return plot < 0 ? 'market' : { plot };
  }
  return site;
}

export function crewJobActivity(notice: Notice): Exclude<HeroActivity, 'walk'> {
  if (notice.kind === 'mochi') return 'sniff';
  if (notice.skill === 'routes') return 'deliver';
  if (notice.site === 'field') return 'harvest';
  if (notice.site === 'orchard') return 'pick';
  if (notice.site === 'bakery') return 'bake';
  return 'deliver';
}

export function heroJob(town: Town, action: TownAction): Job | null {
  const local = town.districts[town.activeDistrict];
  if ('plot' in action) {
    const kind =
      action.type === 'build' ? action.kind : local.plots[action.plot]?.kind;
    if (!kind) return null;
    const destination = BUILDINGS[kind].name;
    const target = { plot: action.plot };
    if (action.type === 'build' || action.type === 'upgrade')
      return {
        target,
        activity: 'build',
        label: action.type === 'build' ? 'Building' : 'Making improvements',
        destination,
      };
    const activity = {
      field: 'harvest',
      orchard: 'pick',
      bakery: 'bake',
      dairy: 'milk',
      creamery: 'churn',
    } as const;
    const label = {
      field: 'Cutting wheat',
      orchard: 'Picking apples',
      bakery:
        action.type === 'produce' ? 'Shaping the dough' : 'Packing fresh bread',
      dairy: 'Milking the cows',
      creamery:
        action.type === 'produce' ? 'Folding the curds' : 'Wrapping cheese',
    }[kind];
    return { target, activity: activity[kind], label, destination };
  }
  switch (action.type) {
    case 'assignCrew': {
      if (action.worker !== 'maya' || town.activeDistrict !== 0) return null;
      const notice = getCrewBoard(town).jobs.find(
        (job) => job.id === action.job,
      );
      if (!notice) return null;
      return {
        target: crewSiteTarget(town, notice.site),
        activity: crewJobActivity(notice),
        label: 'Starting the job',
        destination: notice.title,
      };
    }
    case 'takeOffice':
      return town.activeDistrict === 0
        ? {
            target: 'civic',
            activity: 'celebrate',
            label: 'Taking office',
            destination: 'Riverbend town hall',
          }
        : null;
    case 'joinCommons':
    case 'stockCommons':
    case 'openCommons':
    case 'visitCommons': {
      const { chapter } = getCommons(town);
      if (action.type === 'joinCommons')
        return {
          target: 'gathering',
          activity: 'celebrate',
          label: local.id === 0 ? 'Sharing supper with Bea' : chapter.join,
          destination: 'Village green',
        };
      if (action.type === 'stockCommons')
        return {
          target: 'gathering',
          activity: 'deliver',
          label: chapter.contribute,
          destination: 'Village green',
        };
      const venue = chapter.venues[action.kind];
      if (action.type === 'openCommons')
        return {
          target: 'gathering',
          activity: 'build',
          label: `Opening the ${venue.name.toLowerCase()}`,
          destination: 'Village green',
        };
      const visit = venue.choices[action.choice];
      return {
        target: visit.target,
        activity: visit.activity,
        label: visit.label,
        destination:
          visit.target === 'gathering'
            ? venue.name
            : visit.target === 'station'
              ? 'Station path'
              : visit.target === 'civic'
                ? 'Town works'
                : 'Market path',
      };
    }
    case 'deliverOuting':
      return {
        target: 'market',
        activity: 'deliver',
        label: 'Giving Bea the loaf',
        destination: 'Bea at the market',
      };
    case 'deliver': {
      const order = town.orders[action.slot];
      if (!order) return null;
      const request = getResidentRequest(order);
      return {
        target: request.site,
        activity: 'deliver',
        label: 'Handing over the order',
        destination: 'Meeting ' + order.resident,
      };
    }
    case 'sell':
      return {
        target: 'market',
        activity: 'deliver',
        label: 'Trading at the stall',
        destination: 'Market stall',
      };
    case 'fundProject':
      return {
        target: 'civic',
        activity: 'build',
        label: 'Working with the builders',
        destination: 'Town works',
      };
    case 'commissionWork':
      return {
        target: 'works',
        activity: 'build',
        label: 'Opening the public work',
        destination: 'Public works',
      };
    case 'dispatchCharter':
      return {
        target: 'station',
        activity: 'deliver',
        label: 'Loading the freight',
        destination: 'Freight stop',
      };
    case 'hostGathering':
      return {
        target: 'gathering',
        activity: 'celebrate',
        label: 'Welcoming the neighbors',
        destination: 'Village green',
      };
    default:
      return null;
  }
}
