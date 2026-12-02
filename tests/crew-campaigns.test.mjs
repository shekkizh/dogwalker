import assert from 'node:assert/strict';
import test from 'node:test';
import { getCrewBoard, mayaReservedFor } from '../lib/town/crew.ts';
import { applyAction, createTown, decodeTown } from '../lib/town/simulation.ts';

// Run independently with node --experimental-strip-types --test tests/crew-campaigns.test.mjs.
// Four towns share the same 20-day horizon and a 10-second production-clock tick per bell.
const SEEDS = [3, 14, 121, 311];
const EPOCH = 1700000000000;
const DAYS = 20;
const SCENARIOS = [
  { name: 'Forecast shelter', plan: true, shelter: true, harvestThrough: DAYS },
  {
    name: 'Always fund wages',
    plan: true,
    shelter: false,
    harvestThrough: DAYS,
  },
  { name: 'Posted order', plan: false, shelter: false, harvestThrough: DAYS },
  { name: 'No harvesting', plan: true, shelter: false, harvestThrough: 0 },
];

function campaign(seed, firstPriority, scenario) {
  let now = EPOCH + seed;
  let town = createTown(now);
  let election = 0;
  let served = 0;
  let offered = 0;
  let stockBlocks = 0;
  function play(action) {
    const result = applyAction(town, action, now);
    assert.equal(
      result.ok,
      true,
      JSON.stringify({
        seed,
        scenario: scenario.name,
        action,
        message: result.message,
      }),
    );
    town = result.town;
  }

  while (town.crew.day <= DAYS) {
    const { day, bell } = town.crew;
    if (
      day <= scenario.harvestThrough &&
      !mayaReservedFor(town, { type: 'collect', plot: 0 })
    ) {
      for (const [plot, good] of [
        [0, 'wheat'],
        [1, 'apples'],
      ]) {
        if (
          town.inventory[good] < 2 &&
          town.districts[0].plots[plot].readyAt <= now
        )
          play({ type: 'collect', plot });
      }
    }
    let board = getCrewBoard(town);
    const candidate = board.workers.find(
      (worker) => !worker.hired && !worker.hireReason,
    );
    if (candidate) {
      play({ type: 'hireCrew', worker: candidate.id });
      board = getCrewBoard(town);
    }
    if (board.canTakeOffice && !mayaReservedFor(town, { type: 'takeOffice' })) {
      play({ type: 'takeOffice' });
      election = day;
    }
    if (town.crew.mayor && !town.crew.term.priority) {
      const hasGrant = town.crew.term.river + town.crew.term.pantry > 0;
      const priority =
        hasGrant && scenario.finishWithPantry ? 'pantry' : firstPriority;
      play({ type: 'chooseCrewPriority', day, priority });
    }
    board = getCrewBoard(town);
    if (town.crew.mayor && bell < board.bells && !town.crew.directive) {
      const shelter = scenario.shelter && /rain|wind/i.test(board.forecast);
      play({
        type: 'issueDirective',
        day,
        directive: shelter ? 'shelter' : 'stipend',
      });
      board = getCrewBoard(town);
    }
    // Count only full days in office. A later inauguration changes the denominator.
    if (bell === board.bells && election && day > election) {
      offered += board.jobs.length;
      served += board.jobs.filter((job) => job.status === 'done').length;
    }
    const notices = [...board.jobs];
    if (scenario.plan)
      notices.sort(
        (a, b) =>
          Number(b.category === 'mandate') - Number(a.category === 'mandate') ||
          a.due - b.due,
      );
    for (const notice of notices) {
      const job = board.jobs[notice.id];
      if (job.status !== 'open') continue;
      const options = job.options.filter((option) => !option.reason);
      if (!options.length) {
        // One blocked dispatch decision per request and bell, regardless of crew size.
        if (
          job.options.some((option) =>
            /^Needs \d+ (apples|wheat)/.test(option.reason ?? ''),
          )
        )
          stockBlocks++;
        continue;
      }
      if (scenario.plan)
        options.sort((a, b) => a.duration - b.duration || a.wage - b.wage);
      play({
        type: 'assignCrew',
        day,
        bell,
        job: job.id,
        worker: options[0].worker,
      });
      board = getCrewBoard(town);
    }
    play({ type: 'advanceCrew', day, bell });
    const restored = decodeTown(JSON.stringify(town));
    assert.ok(restored, `Unreadable save on day ${day}, bell ${bell}`);
    town = restored;
    now += 10000;
  }
  assert.ok(election, `No election in ${DAYS} days for seed ${seed}`);
  return {
    seed,
    election,
    served,
    offered,
    coins: town.coins,
    river: town.crew.term.river,
    pantry: town.crew.term.pantry,
    stockBlocks,
  };
}

function matched(firstPriority, scenario, report) {
  const runs = SEEDS.map((seed) => campaign(seed, firstPriority, scenario));
  const totals = {
    served: 0,
    offered: 0,
    coins: 0,
    river: 0,
    pantry: 0,
    stockBlocks: 0,
  };
  for (const run of runs)
    for (const key of Object.keys(totals)) totals[key] += run[key];
  report.diagnostic(
    JSON.stringify({
      priority: firstPriority,
      scenario: scenario.name,
      seeds: SEEDS,
      electionDays: runs.map((run) => run.election),
      ...totals,
    }),
  );
  return totals;
}

test('matched staffing, weather, and supply policies lead to different public outcomes', (t) => {
  for (const priority of ['river', 'pantry']) {
    const [forecast, wages, posted, unstocked] = SCENARIOS.map((scenario) =>
      matched(priority, scenario, t),
    );
    assert.equal(forecast.offered, wages.offered);
    assert.ok(forecast.served > wages.served);
    assert.ok(wages.coins > forecast.coins);
    assert.ok(wages[priority] > posted[priority]);
    assert.ok(unstocked.stockBlocks > wages.stockBlocks);
  }
});

test('the first public investment affects later terms under the same supply cutoff', (t) => {
  const rules = {
    ...SCENARIOS[0],
    name: 'Harvest through day 11, then pursue pantry terms',
    harvestThrough: 11,
    finishWithPantry: true,
  };
  const firstRiver = matched('river', rules, t);
  const firstPantry = matched('pantry', rules, t);
  assert.ok(firstRiver.river > 0);
  assert.ok(firstPantry.pantry > firstRiver.pantry);
  assert.ok(firstPantry.stockBlocks < firstRiver.stockBlocks);
});
