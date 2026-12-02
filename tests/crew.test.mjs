import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  createTown,
  decodeTown,
  getCivicProject,
  harvestCoins,
} from '../lib/town/simulation.ts';
import { getCrewBoard, mayaReservedFor } from '../lib/town/crew.ts';

function take(town, action) {
  const result = applyAction(
    town,
    action,
    town.crew.day * 86400000 + town.crew.bell * 7200000,
  );
  assert.equal(result.ok, true, result.message);
  assert.deepEqual(decodeTown(JSON.stringify(result.town)), result.town);
  return result.town;
}
function advance(town) {
  const { day, bell } = town.crew;
  return take(town, { type: 'advanceCrew', day, bell });
}
function assign(town, job, worker = 'maya') {
  const { day, bell } = town.crew;
  return take(town, { type: 'assignCrew', day, bell, job, worker });
}
function reject(town, action) {
  const result = applyAction(town, action, 0);
  assert.equal(result.ok, false);
  assert.equal(result.town, town);
}

test('a legacy save opens a stable board and invalid schedules never displace it', () => {
  const original = createTown(17);
  const legacy = structuredClone(original);
  delete legacy.crew;
  assert.deepEqual(decodeTown(JSON.stringify(legacy)), original);
  let town = assign(original, 0);
  assert.equal(
    getCrewBoard(town).workers[0].assignment,
    'Mochi’s morning walk',
  );
  reject(town, { type: 'assignCrew', day: 1, bell: 0, job: 1, worker: 'maya' });
  reject(town, { type: 'assignCrew', day: 1, bell: 0, job: 1, worker: 'june' });
  reject(town, { type: 'hireCrew', worker: 'june' });
  reject(town, { type: 'takeOffice' });
  reject(town, { type: 'issueDirective', day: 1, directive: 'shelter' });
  for (const change of [
    (c) => {
      c.jobs[1] = {
        ...c.jobs[1],
        worker: 'maya',
        status: 'working',
        remaining: 1,
      };
    },
    (c) => {
      c.jobs[0].worker = 'theo';
    },
    (c) => {
      c.jobs[0].remaining = 6;
    },
    (c) => {
      c.jobs[0].kind = 'other';
    },
    (c) => {
      c.hired = ['june', 'june'];
    },
    (c) => {
      c.directive = 'shelter';
    },
    (c) => {
      c.dayRank = 1;
    },
    (c) => {
      c.bell = 5;
    },
  ]) {
    const broken = structuredClone(town);
    change(broken.crew);
    assert.equal(decodeTown(JSON.stringify(broken)), null);
  }
  town = advance(town);
  assert.equal(town.crew.trust, 1);
  assert.equal(town.coins, original.coins + 10);
  reject(town, { type: 'advanceCrew', day: 1, bell: 0 });
  reject(town, { type: 'assignCrew', day: 1, bell: 0, job: 1, worker: 'maya' });
});

test('a forecast can clear or interrupt the same outdoor request, closing its deadline', () => {
  // Both mornings offer the same trellis and rolls. These town seeds differ
  // in their noon weather. The same choice can miss even after a timely start.
  for (const [seed, expected] of [
    [2, 'done'],
    [5, 'missed'],
  ]) {
    let town = advance(assign(createTown(seed), 0));
    const request = getCrewBoard(town).jobs[1];
    assert.equal(request.kind, 'trellis');
    assert.equal(request.options[0].duration, 2);
    town = advance(assign(town, 1));
    const noon = getCrewBoard(town);
    assert.equal(noon.bell, 2);
    assert.equal(noon.jobs.length, 4);
    assert.equal(noon.jobs[1].weatherHold, expected === 'missed');
    town = advance(town);
    assert.equal(town.crew.jobs[1].status, expected);
    assert.equal(town.crew.trust, expected === 'missed' ? 1 : 2);
    assert.equal(getCrewBoard(town).weather, 'Clear skies');
    if (expected === 'missed')
      assert.match(town.crew.bulletin, /weather held up/);
  }
});

test('specialists work in parallel, use shared wages and stock once, and may dispatch while Maya travels', () => {
  let town = advance(assign(createTown(4), 0));
  town = advance(advance(assign(town, 2)));
  assert.equal(town.crew.trust, 2);
  const beforeHire = town.coins;
  town = take(town, { type: 'hireCrew', worker: 'june' });
  assert.equal(town.coins, beforeHire - 30);
  reject(town, { type: 'hireCrew', worker: 'june' });
  reject(town, { type: 'hireCrew', worker: 'bea' });
  const [first, urgent] = [
    getCrewBoard(town).jobs[1],
    getCrewBoard(town).jobs[3],
  ];
  assert.equal(first.kind, 'market');
  assert.equal(urgent.kind, 'chairs');
  assert.equal(
    first.options.find((o) => o.worker === 'maya').reason,
    'Cannot reach the deadline',
  );
  const picked = first.options.find((o) => o.worker === 'june');
  assert.equal(picked.duration, 1);
  assert.equal(picked.wage, 4);
  const balance = town.coins,
    stock = town.inventory.apples;
  town = assign(assign(town, 1, 'june'), 3);
  assert.equal(town.inventory.apples, stock - 1);
  assert.equal(town.coins, balance - 4);
  reject(town, { type: 'assignCrew', worker: 'june', job: 1, bell: 3, day: 1 });
  town = advance(town);
  assert.equal(town.coins, balance - 4 + first.coins + urgent.coins);
  assert.deepEqual(
    town.crew.jobs.map((j) => j.status),
    ['done', 'done', 'done', 'done'],
  );
  town = advance(advance(town));
  town = take(town, { type: 'expand' });
  assert.equal(getCrewBoard(town).jobs[0].options[0].reason, 'Visit Riverbend');
  reject(town, { type: 'assignCrew', worker: 'maya', job: 0, day: 2, bell: 0 });
  town = assign(town, 0, 'june');
  assert.equal(town.activeDistrict, 1);
});

// Play normal moves only, harvesting from the existing town to buy supplies.
// Save and reload after each transaction, including promotion and grants.
function fillBoard(town) {
  let board = getCrewBoard(town);
  const vacancy = board.workers.find((w) => !w.hired && !w.hireReason);
  if (vacancy) town = take(town, { type: 'hireCrew', worker: vacancy.id });
  if (board.canTakeOffice && !mayaReservedFor(town, { type: 'takeOffice' }))
    town = take(town, { type: 'takeOffice' });
  board = getCrewBoard(town);
  if (board.role === 'Mayor' && !town.crew.term.priority)
    town = take(town, {
      type: 'chooseCrewPriority',
      day: board.day,
      priority: town.crew.term.river ? 'pantry' : 'river',
    });
  board = getCrewBoard(town);
  const jobs = [...board.jobs].sort((a, b) => {
    const priority = (job) =>
      job.category === 'mandate' ? 0 : job.category === 'council' ? 1 : 2;
    return priority(a) - priority(b) || a.due - b.due;
  });
  for (const job of jobs) {
    const option = getCrewBoard(town)
      .jobs[job.id].options.filter((o) => !o.reason)
      .sort((a, b) => a.duration - b.duration || a.wage - b.wage)[0];
    if (option) town = assign(town, job.id, option.worker);
  }
  return town;
}

test('earned mayoral office opens weather and budget choices, recurring mandates build actual Riverbend projects', () => {
  let town = createTown(3);
  const roles = new Set();
  let councilSeen = false,
    mandateSeen = false,
    stipendUsed = false,
    shelterUsed = false;
  let grants = 0;
  while (town.crew.day < 40 && grants < 2) {
    if (!mayaReservedFor(town, { type: 'collect', plot: 0 }))
      for (const plot of [0, 1]) town = take(town, { type: 'collect', plot });
    town = fillBoard(town);
    let board = getCrewBoard(town);
    roles.add(board.role);
    if (board.jobs.some((j) => j.category === 'council')) councilSeen = true;
    if (board.jobs.some((j) => j.category === 'mandate')) mandateSeen = true;
    if (board.role === 'Mayor' && board.bell < 5 && !town.crew.directive) {
      const directive = !stipendUsed || board.day % 2 ? 'stipend' : 'shelter';
      town = take(town, { type: 'issueDirective', day: board.day, directive });
      reject(town, { type: 'issueDirective', day: board.day, directive });
      board = getCrewBoard(town);
      if (directive === 'stipend') {
        assert.ok(
          board.jobs.every((j) => j.options.every((o) => o.wage === 0)),
        );
        stipendUsed = true;
      } else {
        assert.ok(board.jobs.every((j) => !j.weatherHold));
        shelterUsed = true;
      }
    }
    const before = town;
    town = advance(town);
    if (town.districts[0].civicStage > before.districts[0].civicStage) {
      assert.equal(town.crew.mandates, 3 * (grants + 1));
      assert.equal(
        town.districts[0].civicStage,
        before.districts[0].civicStage + 1,
      );
      assert.equal(
        harvestCoins(town.districts[0]),
        harvestCoins(before.districts[0]) + 2,
      );
      assert.ok(
        town.crew.bulletin.includes(
          getCivicProject(before, 0).title.toLowerCase(),
        ),
      );
      reject(town, {
        type: 'advanceCrew',
        day: before.crew.day,
        bell: before.crew.bell,
      });
      grants++;
    }
  }
  assert.deepEqual(
    [...roles],
    ['Dog walker', 'Crew lead', 'Town manager', 'Mayor'],
  );
  assert.equal(town.crew.hired.length, 3);
  assert.ok(councilSeen && mandateSeen && stipendUsed && shelterUsed);
  assert.equal(grants, 2);
});

test('distinct Riverbend green memories from a legacy town count toward hiring', () => {
  let town = take(createTown(0), { type: 'collect', plot: 0 });
  town = take(town, { type: 'deliver', slot: 0 });
  town = take(town, { type: 'joinCommons', district: 0 });
  town = take(town, { type: 'openCommons', district: 0, kind: 'kitchen' });
  for (const visits of [0, 1])
    town = take(town, {
      type: 'visitCommons',
      district: 0,
      kind: 'kitchen',
      visits,
      choice: 0,
    });
  assert.equal(getCrewBoard(town).workers[1].hireReason, null);
  assert.match(
    getCrewBoard(town).nextMilestone,
    /1 memory from the green · 1 delivery/,
  );
  town = take(town, {
    type: 'visitCommons',
    district: 0,
    kind: 'kitchen',
    visits: 2,
    choice: 1,
  });
  const legacy = structuredClone(town);
  delete legacy.crew;
  town = decodeTown(JSON.stringify(legacy));
  assert.equal(town.crew.trust, 0);
  assert.match(getCrewBoard(town).nextMilestone, /2 memories from the green/);
  town = take(town, { type: 'hireCrew', worker: 'bea' });
  assert.equal(getCrewBoard(town).role, 'Crew lead');
  reject(town, { type: 'takeOffice' });
});

test('withdrawing a worker releases the reservation and forfeits the committed stock, wage and payout', () => {
  let town = advance(assign(createTown(4), 0));
  town = advance(advance(assign(town, 2)));
  town = take(town, { type: 'hireCrew', worker: 'june' });
  town = assign(town, 3, 'maya');
  const current = getCrewBoard(town).jobs[3].title;
  for (const action of [
    { type: 'collect', plot: 0 },
    { type: 'sell', quantity: 1, good: 'apples' },
    { type: 'visit', district: 1 },
    { type: 'expand' },
    { type: 'sniffTrail', district: 0, serial: 1, spot: 0 },
    { type: 'chartLanding', mark: 'ring' },
  ]) {
    assert.equal(mayaReservedFor(town, action), current);
    const result = applyAction(town, action, 0);
    assert.equal(result.town, town);
    assert.ok(result.message.includes(current));
    assert.match(result.message, /Crew shifts on the Village board/);
  }
  assert.equal(
    mayaReservedFor(town, {
      type: 'issueDirective',
      day: 1,
      directive: 'shelter',
    }),
    null,
  );
  const before = town;
  town = assign(town, 1, 'june');
  assert.equal(town.coins, before.coins - 4);
  assert.equal(town.inventory.apples, before.inventory.apples - 1);
  const release = {
    type: 'releaseCrew',
    worker: 'june',
    job: 1,
    bell: 3,
    day: 1,
  };
  reject(town, { ...release, bell: 2 });
  reject(town, { ...release, worker: 'maya' });
  town = take(town, release);
  reject(town, release);
  assert.equal(town.coins, before.coins - 4);
  assert.equal(town.inventory.apples, before.inventory.apples - 1);
  assert.equal(getCrewBoard(town).jobs[1].status, 'withdrawn');
  assert.equal(getCrewBoard(town).workers[1].assignment, null);
  reject(town, { type: 'assignCrew', worker: 'june', job: 1, bell: 3, day: 1 });
  town = take(town, { ...release, worker: 'maya', job: 3 });
  assert.equal(mayaReservedFor(town, { type: 'collect', plot: 0 }), null);
  town = take(town, { type: 'collect', plot: 0 });
  const balance = town.coins;
  town = advance(advance(town));
  assert.equal(town.coins, balance);
  assert.equal(town.crew.trust, before.crew.trust);
  assert.equal(town.crew.jobs[1].status, 'withdrawn');
});

// An in-progress mayoral shift played with the pre-timetable simulation.
// June is already working a mandate and Theo starts his second job at 10 am.
function previousMayoralShift() {
  const town = createTown(0);
  town.crew = {
    seed: 3487918083,
    day: 8,
    bell: 1,
    dayRank: 2,
    hired: ['june', 'theo', 'bea'],
    trust: 36,
    councilJobs: 5,
    mayor: true,
    mandates: 2,
    directive: 'stipend',
    jobs: [
      { kind: 'keys', status: 'done', remaining: 0, worker: 'theo' },
      { kind: 'trellis', status: 'working', remaining: 1, worker: 'maya' },
      { kind: 'rolls', status: 'done', remaining: 0, worker: 'bea' },
      { kind: 'allotments', status: 'working', remaining: 3, worker: 'theo' },
      { kind: 'nursery', status: 'working', remaining: 1, worker: 'june' },
    ],
    bulletin:
      'Theo finished “Keys for the gatekeeper” (+18 coins). Bea finished “Rolls for the station” (+27 coins).',
  };
  return town;
}
test('an old mayor keeps the promised shift and chooses the next term before new morning requests', () => {
  const old = previousMayoralShift();
  let town = decodeTown(JSON.stringify(old));
  assert.deepEqual(town.crew.jobs, old.crew.jobs);
  assert.equal(town.crew.timetable, false);
  assert.ok(
    getCrewBoard(town).workers.every((w) => w.availability === '8 am–6 pm'),
  );
  town = advance(town);
  assert.equal(town.crew.mandates, 3);
  assert.equal(town.districts[0].civicStage, 1);
  town = advance(advance(advance(town)));
  assert.ok(getCrewBoard(town).advanceReason);
  reject(town, { type: 'advanceCrew', day: 8, bell: 5 });
  town = take(town, { type: 'chooseCrewPriority', day: 8, priority: 'river' });
  reject(town, { type: 'chooseCrewPriority', day: 8, priority: 'pantry' });
  town = advance(town);
  assert.equal(town.crew.term.posted, 'river');
  assert.equal(town.crew.timetable, true);
  assert.equal(town.crew.jobs.length, 6);
  assert.deepEqual(
    getCrewBoard(town)
      .workers.slice(1)
      .map((w) => w.availability)
      .sort(),
    ['10 am–4 pm', '8 am–noon', 'noon–6 pm'],
  );
  const opts = getCrewBoard(town).jobs.flatMap((j) => j.options);
  assert.ok(opts.some((o) => o.reason === 'On call from noon'));
  town = advance(advance(town));
  assert.ok(
    getCrewBoard(town).jobs.some((j) =>
      j.options.some((o) => o.reason === 'Off duty at noon'),
    ),
  );
  reject(town, { type: 'chooseCrewPriority', day: 8, priority: 'river' });
});

test('public priorities earn different daily benefits and unlock regional requests after the first completed term', () => {
  for (const priority of ['river', 'pantry']) {
    let town = decodeTown(JSON.stringify(previousMayoralShift()));
    let useCount = 0;
    let regionalSeen = false;
    let completed = false;
    while (town.crew.day < 28 && !(completed && regionalSeen && useCount > 0)) {
      const board = getCrewBoard(town);
      if (!town.crew.term.priority)
        town = take(town, {
          type: 'chooseCrewPriority',
          day: board.day,
          priority,
        });
      if (!town.crew.directive && board.bell < 5)
        town = take(town, {
          type: 'issueDirective',
          day: board.day,
          directive: 'shelter',
        });
      if (!mayaReservedFor(town, { type: 'collect', plot: 0 })) {
        for (const plot of [0, 1]) town = take(town, { type: 'collect', plot });
      }
      for (const j of [...getCrewBoard(town).jobs].sort(
        (a, b) => (b.category === 'mandate') - (a.category === 'mandate'),
      )) {
        if (j.status !== 'open') continue;
        if (['harbor', 'gauges', 'breadline', 'orchardmeal'].includes(j.kind))
          regionalSeen = true;
        const opts = getCrewBoard(town).jobs[j.id].options.filter(
          (o) => !o.reason,
        );
        const opt =
          opts.find((o) => o.benefitId === priority) ??
          opts.sort((a, b) => a.duration - b.duration)[0];
        if (!opt) continue;
        const before = town;
        town = assign(town, j.id, opt.worker);
        if (opt.benefitId === priority) {
          useCount++;
          assert.equal(town.crew.jobs[j.id].benefit, priority);
          if (priority === 'pantry') {
            assert.ok(Object.keys(j.stock).length);
            assert.deepEqual(town.inventory, before.inventory);
          } else {
            assert.equal(j.skill, 'routes');
            const hired = board.workers.find((w) => w.id === opt.worker);
            assert.equal(
              opt.work,
              j.work - Number(hired.skill === j.skill) - 1,
            );
          }
        }
      }
      town = advance(town);
      if (town.crew.term[priority] > 0) completed = true;
    }
    assert.ok(completed, priority + ' must be viable');
    assert.ok(useCount > 0, priority + ' grant must take effect');
    assert.ok(regionalSeen, priority + ' opens a regional service request');
  }
});
