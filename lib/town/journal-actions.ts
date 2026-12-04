import { BUILDINGS, type Town, type TownAction } from './town-state.ts';
import {
  KEEPSAKES,
  activeId,
  alternatives,
  outingRoute,
  offerId,
  steps,
  outingSeries,
  type JournalAction,
  type MayaJournalState,
} from './maya-journal.ts';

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
      `Started “${outingRoute(town, plan, action.id).title}”.`,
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
    story = outingSeries[theme],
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
