'use client';

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Crosshair,
  Feather,
  Flag,
  Hand,
  Headphones,
  Leaf,
  LayoutGrid,
  MapPin,
  Minus,
  PawPrint,
  Route,
  Plus,
  Settings,
  Sprout,
  UsersRound,
  X,
} from 'lucide-react';
import {
  BUILDINGS,
  GOODS,
  getGathering,
  getTradeBoard,
  getRegion,
  productionInputs,
  charterReady,
  cargoForHarvest,
  platformInvestments,
  GATHERINGS,
  canAfford,
  districtName,
  districtSpecialty,
  expansionCost,
  getOrders,
  levelProgress,
  population,
  productionAmount,
  type ActionResult,
  type BuildingKind,
  type District,
  type Good,
  type Order,
  type Plot,
  type Town,
  type TownAction,
  type TradeStop,
} from '@/lib/town/town-state';
import { getResidentRequest, isIonasFerry } from '@/lib/town/resident-requests';
import { useTown } from '@/lib/town/use-town';
import { terrainArt } from '@/lib/town/landscape';
import { createTownSound, type TownSoundCue } from '@/lib/town/sound';
import TownMap from './TownMap';
import { Ingredients, unitOfGood } from './Ingredients';
import { Feedback, TownSheet as Sheet } from './TownSheet';
import { ResidentSpeech } from './ResidentSpeech';
import { GatheringArt, ResidentPortrait, TownArt as Art } from './TownArt';
import { useReturnVisit } from '@/lib/town/use-return-visit';
import type { RegionalGoal } from './RegionalAtlas';
import { GreenStory } from './GreenStory';
import {
  getCommons,
  type CommonsChoice,
  type CommonsKind,
} from '@/lib/town/commons';
import { TrailLandmark } from './TrailLandmark';
import { getMayaJournal, type MayaJournalStep } from '@/lib/town/maya-journal';
import { getCrewBoard, mayaReservedFor } from '@/lib/town/crew';
import { heroJob } from '@/lib/town/hero-jobs';
import { heroSitePoint } from '@/lib/town/hero-spots';
import { mochiTrail, type TrailSpot } from '@/lib/town/mochi-trail';
import type { Point as GroundPoint } from '@/lib/town/paths';
import type { HeroCommand } from '@/lib/town/hero-route';
import './town.css';
import './player-hud.css';
import './green-story.css';
import './residents.css';

type PlayerCommand = HeroCommand & {
  destination?: string;
  customer?: string;
  greenGuest?: string;
};

type Section =
  | 'build'
  | 'stock'
  | 'orders'
  | 'districts'
  | 'plot'
  | 'settings'
  | 'account'
  | 'civic'
  | 'gathering'
  | 'charter'
  | 'region'
  | 'commons'
  | 'invitation'
  | 'crew'
  | 'ferry'
  | 'journal';
const FerryTrip = lazy(() => import('./FerryTrip'));
const AtlasReturn = lazy(() => import('./AtlasReturn'));
const StorageView = lazy(() =>
  import('./ProductionViews').then(({ StorageView }) => ({
    default: StorageView,
  })),
);
const ProducerView = lazy(() =>
  import('./ProductionViews').then(({ ProducerView }) => ({
    default: ProducerView,
  })),
);
const ConstructionView = lazy(() =>
  import('./ProductionViews').then(({ ConstructionView }) => ({
    default: ConstructionView,
  })),
);
const CharterSummary = lazy(() =>
  import('./TradeCharters').then(({ CharterSummary }) => ({
    default: CharterSummary,
  })),
);
const TradeCharters = lazy(() =>
  import('./TradeCharters').then(({ TradeCharters }) => ({
    default: TradeCharters,
  })),
);
const RegionalAtlas = lazy(() =>
  import('./RegionalAtlas').then(({ RegionalAtlas }) => ({
    default: RegionalAtlas,
  })),
);
const RegionalEntry = lazy(() =>
  import('./RegionalAtlas').then(({ RegionalEntry }) => ({
    default: RegionalEntry,
  })),
);
const RegionalNetwork = lazy(() =>
  import('./RegionalAtlas').then(({ RegionalNetwork }) => ({
    default: RegionalNetwork,
  })),
);
const DistrictDirectory = lazy(() =>
  import('./DistrictDirectory').then(({ DistrictDirectory }) => ({
    default: DistrictDirectory,
  })),
);
const CivicProject = lazy(() =>
  import('./CivicProject').then(({ CivicProject }) => ({
    default: CivicProject,
  })),
);
const CommonsView = lazy(() =>
  import('./CommonsView').then(({ CommonsView }) => ({ default: CommonsView })),
);
const NextInvitation = lazy(() => import('./NextInvitation'));
const GatheringView = lazy(() =>
  import('./GatheringView').then(({ GatheringView }) => ({
    default: GatheringView,
  })),
);
const SaveTransfer = lazy(() =>
  import('./SaveTransfer').then(({ SaveTransfer }) => ({
    default: SaveTransfer,
  })),
);
const MayaJournal = lazy(() =>
  import('./MayaJournal').then(({ MayaJournal }) => ({ default: MayaJournal })),
);
const PlayerAccount = lazy(() =>
  import('./PlayerAccount').then(({ PlayerAccount }) => ({
    default: PlayerAccount,
  })),
);
const ShiftBoard = lazy(() =>
  import('./ShiftBoard').then(({ ShiftBoard }) => ({ default: ShiftBoard })),
);

const tools = [
  { section: 'build', label: 'Build' },
  { section: 'stock', label: 'Storage' },
  { section: 'orders', label: 'Village board' },
  { section: 'districts', label: 'Explore' },
  { section: 'gathering', label: 'Gatherings' },
] as const;
const actionCues: Partial<Record<TownAction['type'], TownSoundCue>> = {
  collect: 'collect',
  deliver: 'deliver',
  deliverOuting: 'deliver',
  sell: 'deliver',
  build: 'build',
  upgrade: 'build',
  fundProject: 'build',
  commissionWork: 'build',
  expand: 'build',
  hostGathering: 'gathering',
  openCommons: 'gathering',
  joinCommons: 'gathering',
  visitCommons: 'gathering',
  hireCrew: 'gathering',
  assignCrew: 'open',
  advanceCrew: 'open',
  takeOffice: 'gathering',
  issueDirective: 'build',
  stockCommons: 'deliver',
  acceptCharter: 'open',
  cancelCharter: 'open',
  dispatchCharter: 'deliver',
  produce: 'open',
  visit: 'open',
};
const buildings = Object.keys(BUILDINGS) as BuildingKind[];
const format = new Intl.NumberFormat('en-US');
const producerFor = (good: Good) =>
  buildings.find((kind) => BUILDINGS[kind].good === good)!;

const compactQuery = '(max-width: 640px), (max-height: 560px)';
function subscribeDisplay(callback: () => void) {
  const compact = window.matchMedia(compactQuery);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  compact.addEventListener('change', callback);
  reduced.addEventListener('change', callback);
  window.addEventListener('storage', callback);
  return () => {
    compact.removeEventListener('change', callback);
    reduced.removeEventListener('change', callback);
    window.removeEventListener('storage', callback);
  };
}
function compactDisplay() {
  return window.matchMedia(compactQuery).matches;
}
function readPreference(which: 'sound' | 'motion') {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem('willowbrook-' + which);
  } catch {
    /* Use browser defaults. */
  }
  return saved === null
    ? which === 'sound' ||
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : saved === 'on';
}
const defaultCompact = () => false;
const defaultPreference = () => true;
const savedSound = () => readPreference('sound');
const savedMotion = () => readPreference('motion');

function ParcelCredit({ offer, request }: { offer: Order; request: Order }) {
  const good = (Object.keys(request.needs) as Good[]).find(
    (item) => (request.needs[item] ?? 0) > (offer.needs[item] ?? 0),
  );
  if (!good) return null;
  return (
    <small className="wb-parcel-credit">
      A market parcel covers 1 {unitOfGood[good]}.
    </small>
  );
}

function Rewards({ order }: { order: Order }) {
  return (
    <span className="wb-rewards">
      <span title="Coins">
        <Art name="coin" />
        <b>{order.coins}</b>
        <span className="wb-sr"> coins</span>
      </span>
      <span title="Experience">
        <Art name="star" />
        <b>{order.xp} XP</b>
      </span>
    </span>
  );
}

function useRegionSummary(town: Town) {
  return useMemo(
    () => ({ region: getRegion(town), residents: population(town) }),
    [town],
  );
}

function StepButton({
  label,
  busy,
  onClick,
}: {
  label: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button className="wb-primary" disabled={busy} onClick={onClick}>
      {label} <ArrowRight size={16} />
    </button>
  );
}

const guideStorageKey = 'willowbrook-current-guide';

function readGuide() {
  try {
    return sessionStorage.getItem(guideStorageKey);
  } catch {
    return null;
  }
}

const noGuide = () => null;

function orderGuide(generation: number, order: Order) {
  return `${generation}/${order.id}`;
}

function TownGame() {
  const { town, ready, now, perform, restore, saveWarning } = useTown();
  const away = useReturnVisit(ready, town.generation);
  const [section, setSection] = useState<Section | null>(null);
  const [ferryReturn, setFerryReturn] = useState<Section | null>(null);
  const [selected, setSelected] = useState(0);
  // An unfinished errand belongs to this tab and this version of its town.
  const savedGuide = useSyncExternalStore(subscribeDisplay, readGuide, noGuide);
  const [selectedGuide, setGuide] = useState<string | null>();
  const guide = selectedGuide === undefined ? savedGuide : selectedGuide;
  const [toolsOpen, setToolsOpen] = useState(false);
  const [greenFolded, setGreenFolded] = useState(false);
  const compact = useSyncExternalStore(
    subscribeDisplay,
    compactDisplay,
    defaultCompact,
  );
  const [foldPreference, setFolded] = useState<boolean | null>(null);
  const folded = foldPreference ?? compact;
  const [zoom, setZoom] = useState(1);
  const [viewKey, setViewKey] = useState(0);
  const workRequest = useRef(0);
  const [focus, setFocus] = useState<
    { kind: 'plot'; index: number } | { kind: 'work'; request: number } | null
  >(null);
  const focusPlot = focus?.kind === 'plot' ? focus.index : null;
  const setFocusPlot = (index: number | null) =>
    setFocus(index == null ? null : { kind: 'plot', index });
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    ok: boolean;
    origin: Section | null;
  } | null>(null);
  const storedSound = useSyncExternalStore(
    subscribeDisplay,
    savedSound,
    defaultPreference,
  );
  const storedMotion = useSyncExternalStore(
    subscribeDisplay,
    savedMotion,
    defaultPreference,
  );
  const [soundOverride, setSound] = useState<boolean | null>(null);
  const [motionOverride, setMotion] = useState<boolean | null>(null);
  const sound = soundOverride ?? storedSound;
  const motion = motionOverride ?? storedMotion;
  const [busy, setBusy] = useState(false);
  const [harvestReward, setHarvestReward] = useState<{
    id: number;
    district: number;
    plot: number;
    good: Good;
    amount: number;
    cargo?: number;
    platformCargo?: number;
  } | null>(null);
  const working = useRef(false);
  const sequence = useRef(0);
  const trip = useRef<{
    command: PlayerCommand;
    generation: number;
    finish: () => void;
  } | null>(null);
  const [heroCommand, setHeroCommand] = useState<PlayerCommand | null>(null);
  const [atDestination, setAtDestination] = useState(false);
  const [trailHunt, setTrailHunt] = useState<{
    district: number;
    serial: number;
    missed: number | null;
  } | null>(null);
  const [handoff, setHandoff] = useState<{
    district: number;
    resident: string;
    line: string;
    point: GroundPoint;
  } | null>(null);

  const audio = useRef<ReturnType<typeof createTownSound> | null>(null);
  const district = town.districts[town.activeDistrict];
  const crew = useMemo(() => getCrewBoard(town), [town]);
  const mayaAssignment = crew.workers[0].assignment;
  const journal = useMemo(() => getMayaJournal(town), [town]);
  const trail = useMemo(() => mochiTrail(town), [town]);
  const hunting =
    trailHunt?.district === district.id &&
    trailHunt.serial === trail.serial &&
    !trail.remaining;
  const freePlots = district.plots.flatMap((plot, index) =>
    plot ? [] : [index],
  );
  const level = levelProgress(town.xp);
  const orders = getOrders(town);
  const pinned =
    guide && guide !== 'green'
      ? orders.find((order) => orderGuide(town.generation, order) === guide)
      : undefined;
  const ticket = pinned ?? orders[0];
  const ticketStory = getResidentRequest(ticket);
  const commons = getCommons(town);
  const outstanding = (Object.keys(ticket.needs) as Good[]).flatMap((good) => {
    const shortage = (ticket.needs[good] ?? 0) - town.inventory[good];
    return shortage > 0
      ? [`${shortage} more ${GOODS[good].toLowerCase()}`]
      : [];
  });
  const currentPlot = district.plots[selected];
  const gathering = getGathering(town, district.id);
  const tradeBoard = getTradeBoard(town);
  const { region, residents } = useRegionSummary(town);
  const currentCharter = tradeBoard?.offers.find(
    (offer) => offer.id === tradeBoard.selected,
  );
  const waitingCharter = tradeBoard && charterReady(tradeBoard);
  const settlementChoice = Boolean(
    currentCharter && platformInvestments(town, currentCharter).length,
  );
  const gatheringBadge = gathering.active
    ? String(gathering.remaining)
    : gathering.ready
      ? 'Host'
      : `${gathering.progress}/${gathering.required}`;
  const gatheringLabel = gathering.active
    ? `${GATHERINGS[gathering.active].name} · ${gathering.remaining} collections left`
    : gathering.ready
      ? 'Ready to host a gathering'
      : `${gathering.progress} of ${gathering.required} preparation points`;
  const location = districtName(district.id);
  const nextDistrict = town.districts.length;
  const costToExpand = expansionCost(town);
  const claims = orders.filter((order) =>
    canAfford(town.inventory, order.needs),
  ).length;
  const unavailable = busy || !ready;
  const close = useCallback(() => setSection(null), []);

  useEffect(() => {
    return () => {
      audio.current?.dispose();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!harvestReward) return;
    const timer = setTimeout(() => setHarvestReward(null), 1600);
    return () => clearTimeout(timer);
  }, [harvestReward]);

  useEffect(() => {
    if (!sound) audio.current?.setEnabled(false);
  }, [sound]);
  useEffect(() => {
    audio.current?.setTerrain(district.terrain);
  }, [district.terrain]);

  // Arm audio from a real player gesture; a saved preference or a timer
  // alone should never make the opening screen begin playing.
  function playCue(cue?: TownSoundCue, enable = sound) {
    if (!enable) return;
    const player = (audio.current ??= createTownSound());
    player.setTerrain(district.terrain);
    player.setEnabled(true);
    if (cue) player.play(cue);
  }

  const currentGuide = guide === 'green' || pinned ? guide : null;
  useEffect(() => {
    if (!ready) return;
    try {
      if (currentGuide) sessionStorage.setItem(guideStorageKey, currentGuide);
      else sessionStorage.removeItem(guideStorageKey);
    } catch {
      // The in-memory selection still works when browser storage is unavailable.
    }
  }, [ready, currentGuide]);

  function pinOrder(order: Order) {
    setTrailHunt(null);
    setGuide(orderGuide(town.generation, order));
    setFolded(false);
    close();
  }

  function openFerry() {
    setFerryReturn(section);
    setSection('ferry');
  }

  function show(next: Section) {
    if (working.current) return;
    playCue('open');
    if (next === 'build') setSelected(freePlots[0] ?? 0);
    if (next === 'commons') {
      setTrailHunt(null);
      setGuide('green');
      setGreenFolded(false);
    }
    setSection(next);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        section ||
        !ready ||
        working.current
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))
      )
        return;
      if (event.key === '6') {
        event.preventDefault();
        setSection('crew');
        return;
      }
      const tool = tools.find((_, index) => String(index + 1) === event.key);
      if (tool) {
        event.preventDefault();
        if (tool.section === 'build')
          setSelected(district.plots.findIndex((plot) => !plot));
        setSection(tool.section);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [section, district, ready]);

  function clearTrip() {
    trip.current = null;
    setHeroCommand(null);
    setAtDestination(false);
    working.current = false;
    setBusy(false);
  }

  useEffect(() => {
    const current = trip.current;
    if (
      current &&
      (current.generation !== town.generation ||
        current.command.district !== town.activeDistrict)
    )
      clearTrip();
  }, [town.generation, town.activeDistrict]);

  useEffect(() => {
    if (!handoff) return;
    const timer = window.setTimeout(() => setHandoff(null), 3600);
    return () => window.clearTimeout(timer);
  }, [handoff]);

  function beginTrip(
    command: Omit<PlayerCommand, 'id' | 'district'>,
    finish: () => void,
    locked = true,
  ) {
    if (!ready || working.current) return;
    if (mayaAssignment) {
      show('crew');
      return;
    }
    playCue();
    const next = { ...command, id: ++sequence.current, district: district.id };
    trip.current = {
      command: next,
      generation: town.generation,
      finish,
    };
    working.current = locked;
    setBusy(locked);
    setAtDestination(false);
    setHeroCommand(next);
    setHandoff(null);
    setToast(null);
    setFocusPlot(null);
    close();
  }

  function heroArrived(id: number) {
    const current = trip.current;
    if (!current || current.command.id !== id) return;
    setAtDestination(true);
  }

  function heroFinished(id: number) {
    const current = trip.current;
    if (!current || current.command.id !== id) return;
    clearTrip();
    if (
      current.generation === town.generation &&
      current.command.district === town.activeDistrict
    )
      current.finish();
  }

  function walkTo(point: GroundPoint) {
    beginTrip(
      { point, activity: 'walk', label: 'Walking with Mochi' },
      () => {},
      false,
    );
  }

  async function execute(
    action: TownAction,
    after?: (result: ActionResult) => void,
    orderedFrom?: Town,
  ) {
    working.current = true;
    setBusy(true);
    let committed: ActionResult | undefined;
    try {
      const result = await perform(action, orderedFrom);
      const customer =
        result.ok && action.type === 'deliver' && orderedFrom
          ? getOrders(orderedFrom, action.district)[action.slot]
          : undefined;
      const offerFerry =
        customer &&
        isIonasFerry(customer) &&
        (!orderedFrom?.journal.ferry ||
          orderedFrom.journal.ferry === 'invited');
      const firstSupper =
        orderedFrom && getCommons(orderedFrom, 0).stage === 'supper';
      const guidingSupper =
        firstSupper &&
        district.id === 0 &&
        !pinned &&
        !journal.active &&
        !toolsOpen;
      let message = result.message;
      if (result.ok && guidingSupper) {
        if (action.type === 'collect' && result.harvest?.good === 'wheat')
          message = 'The wheat is in your basket for Bea.';
        if (action.type === 'deliver' && action.slot === 0)
          message = 'Bea sets supper out on the village green.';
      }
      setToast((previous) => ({
        id: (previous?.id ?? 0) + 1,
        origin: offerFerry ? 'ferry' : section,
        ...result,
        message,
      }));
      if (result.ok) {
        const cue = actionCues[action.type];
        if (cue) audio.current?.play(cue);
        if (action.type === 'deliver' && orderedFrom && customer) {
          const request = getResidentRequest(customer);
          if (offerFerry) openFerry();
          setGuide((current) =>
            current === orderGuide(orderedFrom.generation, customer)
              ? null
              : current,
          );
          setHandoff({
            district: orderedFrom.activeDistrict,
            resident: customer.resident,
            line:
              action.reward === 'exchange' && request.exchange
                ? request.exchange.thanks
                : request.thanks,
            point: heroSitePoint(district.terrain, district.id, request.site),
          });
        }
        if (action.type === 'deliverOuting' && orderedFrom) {
          setHandoff({
            district: orderedFrom.activeDistrict,
            resident: 'Bea',
            point: heroSitePoint(district.terrain, district.id, 'market'),
            line: 'Keep the crooked heel, Maya. That piece is yours.',
          });
        }
        committed = result;
      }
    } catch {
      setToast((previous) => ({
        id: (previous?.id ?? 0) + 1,
        ok: false,
        origin: section,
        message: 'That action was interrupted. Please try again.',
      }));
    } finally {
      working.current = false;
      setBusy(false);
    }
    if (committed) after?.(committed);
  }

  function act(action: TownAction, after?: (result: ActionResult) => void) {
    if (working.current || !ready) return;
    const reserved = mayaReservedFor(town, action);
    if (reserved) {
      show('crew');
      setToast({
        id: ++sequence.current,
        ok: false,
        origin: 'crew',
        message:
          'Maya is working on “' +
          reserved +
          '”. Finish the shift or call her back first.',
      });
      return;
    }
    const job = heroJob(town, action);
    if (!job) {
      if (trip.current) clearTrip();
      playCue();
      return execute(action, after);
    }
    const point = heroSitePoint(district.terrain, district.id, job.target);
    beginTrip(
      {
        point,
        activity: job.activity,
        label: job.label,
        atSite: true,
        destination: job.destination,
        greenGuest:
          action.type === 'visitCommons'
            ? commons.chapter.venues[action.kind].choices[action.choice]
                .resident
            : action.type === 'joinCommons'
              ? commons.chapter.host
              : undefined,
        customer:
          action.type === 'deliver'
            ? town.orders[action.slot]?.resident
            : action.type === 'deliverOuting'
              ? 'Bea'
              : undefined,
      },
      () => {
        if (section && !after) setSection(section);
        void execute(action, after, town);
      },
    );
  }

  function investigate(spot: TrailSpot) {
    if (!hunting || working.current) return;
    const goodLead = spot.node === trail.correct.node;
    beginTrip(
      {
        point: spot.point,
        activity: 'sniff',
        label: 'Following the scent',
        destination: spot.name,
        atSite: true,
      },
      () => {
        if (goodLead) {
          setTrailHunt(null);
          void execute(
            {
              type: 'sniffTrail',
              serial: trail.serial,
              district: district.id,
              spot: spot.node,
            },
            undefined,
            town,
          );
        } else {
          setTrailHunt({
            district: district.id,
            serial: trail.serial,
            missed: spot.node,
          });
          setToast({
            id: sequence.current,
            ok: true,
            origin: null,
            message:
              'Mochi sniffs, then swivels his ears toward the other trail.',
          });
        }
      },
    );
  }

  function openTrail(districtId: number) {
    setTrailHunt({
      district: districtId,
      serial: town.trail.finds,
      missed: null,
    });
    setToast(null);
    close();
  }

  function startHunt() {
    if (!working.current && !trail.remaining) openTrail(district.id);
  }

  function journalStep(step: MayaJournalStep) {
    if (step.kind === 'handoff' && journal.active) {
      if (!town.inventory.bread) {
        inspectSource(supplier('bread', step.district) ?? supplier('bread'));
      } else if (district.id !== step.district) {
        void act({ type: 'visit', district: step.district }, () =>
          show('journal'),
        );
      } else {
        void act(
          {
            type: 'deliverOuting',
            id: journal.active.outing.id,
            district: step.district,
          },
          close,
        );
      }
      return;
    }
    if (step.kind === 'scent') {
      if (district.id === step.district) openTrail(district.id);
      else
        void act({ type: 'visit', district: step.district }, () =>
          openTrail(step.district),
        );
      return;
    }
    if (step.kind === 'collect' && step.good) {
      const source = supplier(step.good, step.district);
      if (
        source &&
        source.district.id === district.id &&
        source.plot.readyAt != null &&
        source.plot.readyAt <= now
      )
        collectPlot(source.index, true);
      else inspectSource(source);
      return;
    }
    const next = step.kind === 'gather' ? 'gathering' : 'orders';
    if (step.district === district.id) show(next);
    else void act({ type: 'visit', district: step.district }, () => show(next));
  }

  function collectPlot(index: number, center = false) {
    const plot = district.plots[index];
    if (!plot) return;
    void act(
      { type: 'collect', plot: index, district: district.id },
      (result) => {
        const receipt = result.harvest ?? {
          good: BUILDINGS[plot.kind].good,
          amount: productionAmount(plot, district, now),
        };
        setHarvestReward((previous) => ({
          id: (previous?.id ?? 0) + 1,
          district: district.id,
          plot: index,
          ...receipt,
        }));
        if (center) setFocusPlot(index);
        close();
      },
    );
  }

  function selectPlot(index: number) {
    if (working.current) return;
    const plot = district.plots[index];
    if (plot?.readyAt != null && plot.readyAt <= now) {
      collectPlot(index);
      return;
    }
    setSelected(index);
    setFocusPlot(index);
    setSection(district.plots[index] ? 'plot' : 'build');
  }

  type Source = { plot: Plot; district: District; index: number };
  const producers = useMemo(() => {
    const byGood: Record<Good, Source[]> = {
      wheat: [],
      apples: [],
      bread: [],
      milk: [],
      cheese: [],
    };
    // Keep local producers first to avoid a trip when two batches are equally useful.
    for (const owned of [
      district,
      ...town.districts.filter((item) => item.id !== district.id),
    ]) {
      owned.plots.forEach((plot, index) => {
        if (plot)
          byGood[BUILDINGS[plot.kind].good].push({
            plot,
            index,
            district: owned,
          });
      });
    }
    return byGood;
  }, [district, town.districts]);

  function reservedForCharter(plot: Plot, owned = district) {
    return cargoForHarvest(
      town,
      owned.id,
      BUILDINGS[plot.kind].good,
      productionAmount(plot, owned, now),
    ).cargo;
  }

  function supplier(good: Good, restrictedDistrict?: number) {
    const choices =
      restrictedDistrict == null
        ? producers[good]
        : producers[good].filter(
            (site) => site.district.id === restrictedDistrict,
          );
    const ripe = choices.filter(
      (site) => site.plot.readyAt != null && site.plot.readyAt <= now,
    );
    // A resident or workshop needs pantry stock. An entirely earmarked local
    // batch cannot satisfy that need if another district has unreserved stock.
    return (
      ripe.find(
        (site) =>
          productionAmount(site.plot, site.district, now) >
          reservedForCharter(site.plot, site.district),
      ) ??
      ripe[0] ??
      choices[0]
    );
  }

  function inspectSource(source: Source | undefined) {
    if (!source) {
      show('build');
      return;
    }
    const inspect = () => {
      setSelected(source.index);
      setFocusPlot(source.index);
      setSection('plot');
    };
    if (source.district.id !== district.id)
      void act({ type: 'visit', district: source.district.id }, inspect);
    else inspect();
  }

  const outingStep = journal.active?.outing.steps[journal.active.stepIndex];
  const outingProducer =
    outingStep?.kind === 'collect' && outingStep.good
      ? supplier(outingStep.good, outingStep.district)
      : undefined;
  const collectsNow =
    outingProducer?.district.id === district.id &&
    outingProducer.plot.readyAt != null &&
    outingProducer.plot.readyAt <= now;
  const needsLoaf = outingStep?.kind === 'handoff' && !town.inventory.bread;
  const outingWait = Math.max(
    0,
    Math.ceil(((outingProducer?.plot.readyAt ?? now) - now) / 1000),
  );

  function findGoods(good: Good, restrictedDistrict?: number) {
    inspectSource(supplier(good, restrictedDistrict));
  }

  type SupplyStep = {
    type: 'supply';
    label: string;
    source?: Source;
    collect: boolean;
    missing: Good;
    good: string;
    amount: number;
    reserved: number;
    fullyReserved: boolean;
  };
  type TaskStep =
    | SupplyStep
    | { type: 'deliver'; label: string; order: Order; supper: boolean }
    | { type: 'stock' | 'join'; label: string };
  function supplyStep(missing: Good): SupplyStep {
    const source = supplier(missing);
    const ripe = source?.plot.readyAt != null && source.plot.readyAt <= now;
    const local = source?.district.id === district.id;
    const amount =
      source && ripe ? productionAmount(source.plot, source.district, now) : 0;
    const reserved =
      source && ripe ? reservedForCharter(source.plot, source.district) : 0;
    const fullyReserved = reserved > 0 && reserved === amount;
    const good = GOODS[missing].toLowerCase();
    let label = `Visit ${BUILDINGS[producerFor(missing)].name.toLowerCase()}`;
    if (source && !local)
      label = `Visit ${districtName(source.district.id)} for ${good}`;
    else if (source && ripe) {
      const verb = Object.keys(BUILDINGS[source.plot.kind].inputs).length
        ? 'Collect'
        : 'Harvest';
      label = fullyReserved
        ? `Load ${amount} ${good} for charter`
        : `${verb} ${amount} ${good}`;
    }
    return {
      type: 'supply',
      good,
      missing,
      label,
      amount,
      reserved,
      fullyReserved,
      source,
      collect: Boolean(ripe && local),
    };
  }

  function orderStep(order: Order, supper = false): TaskStep {
    const missing = (Object.keys(order.needs) as Good[]).find(
      (good) => town.inventory[good] < (order.needs[good] ?? 0),
    );
    if (missing) return supplyStep(missing);
    return {
      label: supper ? 'Bring wheat to Bea' : 'Deliver order',
      type: 'deliver',
      order,
      supper,
    };
  }

  function runStep(step: TaskStep, reward?: 'exchange') {
    switch (step.type) {
      case 'deliver':
        void act(
          { type: 'deliver', slot: step.order.slot, id: step.order.id, reward },
          step.supper ? close : undefined,
        );
        break;
      case 'stock':
        void act({ type: 'stockCommons', district: district.id }, close);
        break;
      case 'join':
        void act({ type: 'joinCommons', district: district.id }, () =>
          show('commons'),
        );
        break;
      case 'supply':
        if (step.collect && step.source) collectPlot(step.source.index, true);
        else inspectSource(step.source);
        break;
    }
  }

  function orderAction(order: Order, supper = false) {
    const step = orderStep(order, supper);
    const exchange = getResidentRequest(order).exchange;
    if (step.type === 'deliver' && exchange)
      return (
        <div className="resident-payment" aria-label="Choose your payment">
          <StepButton
            label={`Take ${order.coins} coins`}
            busy={unavailable}
            onClick={() => runStep(step)}
          />
          <button
            className="resident-swap"
            disabled={unavailable}
            onClick={() => runStep(step, 'exchange')}
          >
            <Art name={exchange.good} />
            <span>
              Trade for {exchange.quantity} {GOODS[exchange.good].toLowerCase()}
              {exchange.coins > 0 && ` + ${exchange.coins} coins`}
            </span>
          </button>
        </div>
      );
    const button = (
      <StepButton
        label={step.label}
        busy={unavailable}
        onClick={() => {
          if (section === 'orders' && step.type === 'supply') pinOrder(order);
          runStep(step);
        }}
      />
    );
    if (
      step.type === 'supply' &&
      pinned?.id === order.id &&
      step.source?.district.id === district.id &&
      step.source.plot.readyAt != null &&
      step.source.plot.readyAt > now
    ) {
      const remaining = Math.ceil((step.source.plot.readyAt - now) / 1000);
      return (
        <div className="wb-order-allocation">
          <small>
            {GOODS[step.missing]} ready in {remaining}s
          </small>
          {button}
        </div>
      );
    }
    if (step.type !== 'supply' || !step.reserved) return button;
    return (
      <div className="wb-order-allocation">
        <small>
          {step.fullyReserved
            ? `Charter reserves all ${step.amount} ${step.good}. ${order.resident} still needs ${(order.needs[step.missing] ?? 0) - town.inventory[step.missing]}.`
            : `${step.reserved} of ${step.amount} for charter cargo`}
        </small>
        {button}
        {step.fullyReserved && (
          <button className="wb-review-charter" onClick={() => show('charter')}>
            Review charter
          </button>
        )}
      </div>
    );
  }

  function greenPreparation(): TaskStep | undefined {
    if (commons.stage === 'supper') return orderStep(orders[0], true);
    if (commons.stage === 'invited')
      return {
        type: 'join',
        label: commons.chapter.join,
      };
    if (commons.stage !== 'contribute') return undefined;
    const chapter = commons.chapter;
    if (town.inventory[chapter.good] < chapter.amount)
      return supplyStep(chapter.good);
    return { type: 'stock', label: chapter.contribute };
  }

  function openGreen(kind: CommonsKind) {
    void act({ type: 'openCommons', district: district.id, kind }, close);
  }

  function visitGreen(choice: CommonsChoice) {
    const place = commons.place;
    if (place)
      void act(
        {
          type: 'visitCommons',
          district: district.id,
          kind: place.kind,
          choice,
          visits: place.visits,
        },
        close,
      );
  }

  const greenStep = greenPreparation();

  function visitGoal(goal: RegionalGoal) {
    const owner = town.districts[goal.district];
    if (goal.kind === 'harvest' || goal.kind === 'craft') {
      const workshopGoal = goal.kind === 'craft';
      const sites = owner.plots.flatMap((plot, index) =>
        plot &&
        Boolean(Object.keys(BUILDINGS[plot.kind].inputs).length) ===
          workshopGoal
          ? [{ plot, index, district: owner }]
          : [],
      );
      const target =
        sites.find(
          (site) => site.plot.readyAt != null && site.plot.readyAt <= now,
        ) ??
        sites.find(
          (site) =>
            site.plot.readyAt === null &&
            canAfford(town.inventory, productionInputs(site.plot, owner)),
        ) ??
        sites[0];
      inspectSource(target);
      return;
    }
    const next = goal.kind === 'gather' ? 'gathering' : 'orders';
    if (owner.id === district.id) show(next);
    else void act({ type: 'visit', district: owner.id }, () => show(next));
  }

  function viewWork(id: number) {
    const locate = () => {
      workRequest.current++;
      setFocus({ kind: 'work', request: workRequest.current });
      setToast(null);
      close();
    };
    if (id === district.id) locate();
    else void act({ type: 'visit', district: id }, locate);
  }

  function arriveInDistrict() {
    setFocusPlot(null);
    setViewKey((key) => key + 1);
    close();
  }

  function exploreDistrict(id: number) {
    if (id === district.id) arriveInDistrict();
    else void act({ type: 'visit', district: id }, arriveInDistrict);
  }

  function travelToGreen(id: number) {
    const action: TownAction =
      id === nextDistrict
        ? { type: 'expand' }
        : { type: 'visit', district: id };
    void act(action, () => {
      setGuide('green');
      setGreenFolded(false);
      arriveInDistrict();
    });
  }

  const venueTheme = commons.place?.kind === 'kitchen' ? 'wheat' : 'lantern';
  const venueOuting =
    !commons.place?.local &&
    (journal.active?.outing.keepsake === venueTheme
      ? journal.active.outing
      : journal.offers.find((outing) => outing.keepsake === venueTheme));

  function preference(which: 'sound' | 'motion', value: boolean) {
    if (which === 'sound') {
      setSound(value);
      if (value) playCue('open', true);
      else audio.current?.setEnabled(false);
    } else setMotion(value);
    try {
      localStorage.setItem(`willowbrook-${which}`, value ? 'on' : 'off');
    } catch {
      /* Apply to this visit. */
    }
  }

  if (!ready) {
    return (
      <main className="wb-game wb-opening" aria-busy="true">
        <div>
          <Art name="crest" />
          <h1>Willowbrook</h1>
          <output>Opening your town…</output>
        </div>
      </main>
    );
  }

  return (
    <Feedback.Provider value={toast?.origin === section ? toast.message : ''}>
      <main
        className={`wb-game${motion ? '' : ' wb-still'}`}
        data-chartering={Boolean(currentCharter) || undefined}
        data-tools-open={toolsOpen || undefined}
      >
        <TownMap
          town={town}
          crew={crew}
          heroCommand={heroCommand}
          greenGuest={heroCommand?.greenGuest}
          atDestination={atDestination}
          onHeroArrive={heroArrived}
          onHeroComplete={heroFinished}
          onWalk={walkTo}
          customer={handoff?.resident ?? heroCommand?.customer}
          handoff={handoff}
          scentSpots={
            hunting && !heroCommand
              ? trail.choices.filter((s) => s.node !== trailHunt?.missed)
              : []
          }
          onSniff={investigate}
          districtIndex={district.id}
          now={now}
          onSelectPlot={selectPlot}
          onMeetResident={(slot) => {
            if (working.current || !ready) return;
            if (mayaAssignment) {
              show('crew');
              return;
            }
            setTrailHunt(null);
            const order = orders[slot];
            const site = getResidentRequest(order).site;
            beginTrip(
              {
                point: heroSitePoint(district.terrain, district.id, site),
                activity: 'walk',
                label: `Meeting ${order.resident}`,
                atSite: true,
              },
              () => {},
              false,
            );
            if (slot === 0 && district.id === 0 && commons.stage === 'supper') {
              setGuide('green');
              setGreenFolded(false);
            } else {
              pinOrder(order);
            }
          }}
          onSelectCivic={() => show('civic')}
          onSelectCommons={() => show('commons')}
          onVisitLocal={(choice) => {
            if (unavailable) return;
            if (commons.place?.memories[choice]) {
              show('commons');
              return;
            }
            setTrailHunt(null);
            setGuide('green');
            setGreenFolded(false);
            visitGreen(choice);
          }}
          onMeetHost={() =>
            beginTrip(
              {
                point: heroSitePoint(
                  district.terrain,
                  district.id,
                  'gathering',
                ),
                activity: 'celebrate',
                label: `Meeting ${commons.chapter.host}`,
                destination: commons.chapter.occasion,
                greenGuest: commons.chapter.host,
                atSite: true,
              },
              () => show('commons'),
            )
          }
          onSelectTrade={() => show('charter')}
          onSelectRegion={() => show('region')}
          onSelectGathering={() => show('gathering')}
          harvestReward={harvestReward}
          zoom={zoom}
          resetViewKey={viewKey}
          reducedMotion={!motion}
          storyPlot={
            !heroCommand &&
            !mayaAssignment &&
            !journal.active &&
            !hunting &&
            !pinned &&
            greenStep?.type === 'supply' &&
            greenStep.source?.district.id === district.id
              ? {
                  index: greenStep.source.index,
                  label: `For ${commons.chapter.host}`,
                }
              : null
          }
          focusedPlot={focusPlot}
          focusedWork={focus?.kind === 'work' ? focus.request : null}
        />
        <div className="wb-edge" aria-hidden="true" />
        <header className="wb-top">
          <div className="wb-brand wb-player-brand">
            <button
              className="maya-portrait"
              aria-label="Open Maya’s field journal"
              disabled={unavailable}
              onClick={() => show('journal')}
            >
              <Art name={town.crew.mayor ? 'maya-mayor' : 'maya'} />
              <span aria-hidden="true">
                <BookOpen size={11} />
              </span>
            </button>
            <div>
              <h1>Willowbrook</h1>
              <button
                className="maya-journal-link"
                onClick={() => show('journal')}
                disabled={unavailable}
              >
                Maya’s journal <ChevronRight size={11} />
              </button>
              <div className="wb-level">
                <span>Level {level.level}</span>
                <progress
                  className="wb-xp"
                  aria-label="Town level progress"
                  value={level.current}
                  max={level.required}
                  title={`${level.current} / ${level.required} XP`}
                />
              </div>
            </div>
          </div>
          <div className="wb-resources">
            <div className="wb-wallet">
              <div>
                <Art name="coin" />
                <span>
                  <b>{format.format(town.coins)}</b>
                  <small>Coins</small>
                </span>
              </div>
              <div>
                <span className="wb-people">
                  <UsersRound size={21} />
                </span>
                <span>
                  <b>{format.format(residents)}</b>
                  <small>Residents</small>
                </span>
              </div>
            </div>
            <div className="wb-account-controls">
              <button
                type="button"
                className="wb-account-toggle"
                aria-label="Player account"
                disabled={unavailable}
                onClick={() => show('account')}
              >
                Account
              </button>
              <button
                className="wb-setting-btn"
                aria-label="Town settings"
                disabled={unavailable}
                onClick={() => show('settings')}
              >
                <Settings size={20} />
              </button>
            </div>
          </div>
        </header>

        {heroCommand && heroCommand.activity !== 'walk' ? (
          <aside
            className="wb-ticket maya-activity-card"
            data-north={heroCommand.point[1] < 53 || undefined}
            aria-label="Maya’s current action"
          >
            <div className="maya-card-title">
              <PawPrint size={14} /> Maya &amp; Mochi
            </div>
            <output className="maya-command-text">
              <strong>
                {atDestination ? heroCommand.label : 'On the way'}
              </strong>
              <small>{heroCommand.destination ?? heroCommand.label}</small>
            </output>
            {!atDestination && (
              <button className="maya-quiet" onClick={clearTrip}>
                Cancel trip
              </button>
            )}
          </aside>
        ) : mayaAssignment ? (
          <aside
            className="wb-ticket maya-outing-card"
            aria-label="Maya’s shift"
          >
            <div className="maya-card-title">
              <ClipboardList size={15} /> On the job
            </div>
            <strong>{mayaAssignment}</strong>
            <button className="wb-primary" onClick={() => show('crew')}>
              Return to crew shifts <ArrowRight size={15} />
            </button>
          </aside>
        ) : hunting ? (
          <aside
            className="wb-ticket maya-scent-card"
            aria-label="Mochi’s trail"
          >
            <div className="maya-card-title">
              <PawPrint size={15} /> Mochi’s trail{' '}
              <button
                aria-label="Leave the scent trail"
                onClick={() => setTrailHunt(null)}
              >
                <X size={14} />
              </button>
            </div>
            <p>{trail.clue}</p>
            <div className="maya-scent-choices">
              {trail.choices.map((spot) => (
                <button
                  key={spot.node}
                  disabled={trailHunt?.missed === spot.node || unavailable}
                  onClick={() => investigate(spot)}
                >
                  <span>
                    <TrailLandmark kind={spot.kind} /> {spot.name}
                  </span>
                  <ChevronRight size={12} />
                </button>
              ))}
            </div>
          </aside>
        ) : journal.active && guide !== 'green' && !pinned ? (
          <aside
            className="wb-ticket maya-outing-card"
            aria-label="Pinned Maya outing"
          >
            <div className="maya-card-title">
              <BookOpen size={14} /> Maya’s outing
            </div>
            <strong>{journal.active.outing.title}</strong>
            <small>
              {journal.active.ready
                ? 'Ready to write in your journal'
                : `Step ${journal.active.stepIndex + 1} of ${journal.active.outing.steps.length}`}
              {outingWait > 0 &&
                outingProducer &&
                ` · ${BUILDINGS[outingProducer.plot.kind].name} ready in ${outingWait}s`}
            </small>
            <button
              className="wb-primary"
              disabled={unavailable}
              onClick={() =>
                journal.active?.ready
                  ? show('journal')
                  : journal.active &&
                    journalStep(
                      journal.active.outing.steps[journal.active.stepIndex],
                    )
              }
            >
              {journal.active.ready
                ? 'Collect keepsake'
                : needsLoaf
                  ? 'Visit the bakery'
                  : journal.active.outing.steps[journal.active.stepIndex].label}
              <ArrowRight size={15} />
            </button>
            {outingWait > 0 && !trail.remaining && (
              <div className="maya-field-note">
                <button onClick={startHunt} disabled={unavailable}>
                  <PawPrint size={13} /> Follow a scent
                </button>
              </div>
            )}
          </aside>
        ) : !pinned && commons.place?.memories.every(Boolean) ? (
          <Suspense
            fallback={
              <aside className="wb-ticket green-folded">
                <output>Opening the next invitation…</output>
              </aside>
            }
          >
            <NextInvitation
              town={town}
              venue={commons.chapter.venues[commons.place.kind].name}
              busy={unavailable}
              folded={greenFolded}
              reading={section === 'invitation'}
              onRead={() => show('invitation')}
              onClose={close}
              onFold={setGreenFolded}
              onRevisit={() => show('commons')}
              onTravel={travelToGreen}
              onEarn={pinOrder}
              onJournal={() => show('journal')}
            />
          </Suspense>
        ) : !pinned ? (
          <GreenStory
            commons={commons}
            readyToContribute={
              greenStep?.type === 'deliver' || greenStep?.type === 'stock'
            }
            folded={greenFolded}
            onFold={setGreenFolded}
            location={location}
            home={district.id === 0}
            busy={unavailable}
            onMeet={visitGreen}
            prepare={
              greenStep && (
                <>
                  {commons.stage === 'supper' &&
                    greenStep.type === 'supply' && (
                      <ResidentSpeech
                        resident={orders[0].resident}
                        line={getResidentRequest(orders[0]).invitation}
                        sound={sound && !section}
                      />
                    )}
                  <StepButton
                    label={greenStep.label}
                    busy={unavailable}
                    onClick={() => runStep(greenStep)}
                  />
                </>
              )
            }
            onVisit={() => show('commons')}
          />
        ) : (
          <aside
            className={`wb-ticket${folded ? ' wb-folded' : ''}`}
            aria-label="Pinned resident order"
          >
            <button
              className="wb-ticket-cap"
              aria-expanded={!folded}
              aria-controls="wb-ticket-body"
              onClick={() => setFolded(!folded)}
            >
              <Feather size={15} />
              <span>Resident order</span>
              <ChevronDown size={16} className="wb-fold-arrow" />
            </button>
            {folded && compact && (
              <div className="wb-pocket-order" id="wb-ticket-body">
                <div>
                  <ResidentPortrait resident={ticket.resident} />
                  <span>
                    <strong>{ticket.resident}</strong>
                    {outstanding.length
                      ? ` needs ${outstanding.join(' and ')}`
                      : '’s order is ready'}
                  </span>
                </div>
                <ParcelCredit
                  offer={ticket}
                  request={town.orders[ticket.slot]}
                />
                {orderAction(ticket)}
              </div>
            )}
            {!folded && (
              <div className="wb-ticket-body" id="wb-ticket-body">
                <div className="wb-resident">
                  <ResidentPortrait resident={ticket.resident} />
                  <div>
                    <small>
                      {ticket.resident} · {ticketStory.role}
                    </small>
                    <h2>{ticket.title}</h2>
                  </div>
                </div>
                <p className="resident-voice">“{ticketStory.invitation}”</p>
                <ResidentSpeech
                  key={ticket.id}
                  resident={ticket.resident}
                  line={ticketStory.invitation}
                  sound={sound && !section}
                />
                <Ingredients needs={ticket.needs} inventory={town.inventory} />
                <div className="wb-ticket-reward">
                  <small>Reward</small>
                  <Rewards order={ticket} />
                </div>
                <ParcelCredit
                  offer={ticket}
                  request={town.orders[ticket.slot]}
                />
                {orderAction(ticket)}
              </div>
            )}
            <button className="green-back" onClick={() => setGuide('green')}>
              Back to the village green
            </button>
            {(town.harvests < 2 || (!trail.remaining && !folded)) && (
              <div className="maya-field-note">
                {town.harvests < 2 && (
                  <span>Tap a path to walk with Mochi.</span>
                )}
                {!trail.remaining && (
                  <button onClick={startHunt} disabled={unavailable}>
                    <PawPrint size={13} /> Follow a scent
                  </button>
                )}
              </div>
            )}
          </aside>
        )}
        {saveWarning && (
          <output className="wb-storage-alert">{saveWarning}</output>
        )}

        <div className="wb-place">
          {currentCharter && tradeBoard && (
            <div>
              <button
                className="wb-freight-pin"
                disabled={unavailable}
                onClick={() =>
                  waitingCharter && !settlementChoice
                    ? void act({
                        type: 'dispatchCharter',
                        id: currentCharter.id,
                      })
                    : show('charter')
                }
              >
                <Route size={15} />
                {waitingCharter
                  ? settlementChoice
                    ? 'Settle charter'
                    : 'Dispatch charter'
                  : `Cargo ${tradeBoard.loaded[0] + tradeBoard.loaded[1]}/${currentCharter.stops[0].quantity + currentCharter.stops[1].quantity}`}
                <ChevronRight size={13} />
              </button>
            </div>
          )}
          <button
            disabled={unavailable}
            onClick={() => show('districts')}
            title="Explore districts"
          >
            <span className="wb-compass">
              <Compass size={27} strokeWidth={1.5} />
            </span>
            <span>
              <small>District {district.id + 1}</small>
              <strong>{location}</strong>
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
        <nav
          className="wb-tools"
          aria-label="Town tools"
          data-expanded={toolsOpen || undefined}
        >
          {!toolsOpen && (
            <button
              className="wb-board-toggle"
              aria-keyshortcuts="3"
              title="Village board (3)"
              onClick={() => show('orders')}
              disabled={unavailable}
              aria-label="Village board"
            >
              <span className="board-faces" aria-hidden="true">
                {orders.slice(0, 2).map((order) => (
                  <ResidentPortrait key={order.id} resident={order.resident} />
                ))}
              </span>
              Village board
            </button>
          )}
          <button
            className="wb-tools-toggle"
            aria-label="Town tools"
            aria-expanded={toolsOpen}
            aria-controls="town-tool-list"
            onClick={() => setToolsOpen(!toolsOpen)}
          >
            {toolsOpen ? (
              <X size={18} />
            ) : (
              <>
                <LayoutGrid size={18} /> Town tools
              </>
            )}
          </button>
          <div
            id="town-tool-list"
            className="wb-tools-items"
            hidden={!toolsOpen}
          >
            {tools.map((tool, i) => (
              <button
                key={tool.section}
                disabled={unavailable}
                onClick={() => show(tool.section)}
                aria-label={
                  tool.section === 'orders' ? 'Village board' : undefined
                }
                aria-keyshortcuts={String(i + 1)}
                title={
                  tool.section === 'gathering'
                    ? gatheringLabel
                    : tool.section === 'districts' && region?.ready
                      ? 'Your region is ready to commission a public work.'
                      : undefined
                }
              >
                <span className="wb-tool-art">
                  {tool.section === 'gathering' ? (
                    <>
                      <GatheringArt
                        kind={gathering.active ?? gathering.choices[0]}
                        className="wb-art"
                      />
                      <i
                        className={`wb-gathering-badge${gathering.ready ? ' wb-gathering-ready' : ''}`}
                      >
                        {gatheringBadge}
                      </i>
                    </>
                  ) : (
                    <Art name={tool.section} />
                  )}
                  {tool.section === 'districts' && region?.ready && (
                    <i aria-hidden="true">
                      <Flag size={10} />
                    </i>
                  )}
                  {tool.section === 'orders' &&
                    (claims > 0 || waitingCharter) && (
                      <i
                        aria-label={
                          waitingCharter
                            ? 'Charter ready to dispatch'
                            : `${claims} ready to deliver`
                        }
                      >
                        {waitingCharter ? <Flag size={10} /> : claims}
                      </i>
                    )}
                </span>
                <span>{tool.label}</span>
                {tool.section === 'gathering' && (
                  <span className="wb-sr">{gatheringLabel}</span>
                )}
              </button>
            ))}
          </div>
        </nav>
        <div className="wb-camera" aria-label="Map controls">
          <div>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 2}
              onClick={() => setZoom((value) => Math.min(2, value + 0.25))}
            >
              <Plus size={19} />
            </button>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom((value) => Math.max(1, value - 0.25))}
            >
              <Minus size={19} />
            </button>
          </div>
          <button
            aria-label="Center map"
            onClick={() => {
              setFocusPlot(null);
              setZoom(1);
              setViewKey((key) => key + 1);
            }}
          >
            <Crosshair size={17} />
          </button>
        </div>

        {section === 'plot' && currentPlot && (
          <Sheet
            title={BUILDINGS[currentPlot.kind].name}
            context={`${location} · Plot ${selected + 1}`}
            icon={<Sprout />}
            close={close}
          >
            <ProducerView
              town={town}
              plot={currentPlot}
              now={now}
              unavailable={unavailable}
              onCollect={() => collectPlot(selected, true)}
              onFind={findGoods}
              onProduce={() =>
                void act(
                  { type: 'produce', plot: selected, district: district.id },
                  close,
                )
              }
              onUpgrade={() =>
                void act({
                  type: 'upgrade',
                  plot: selected,
                  district: district.id,
                })
              }
            />
          </Sheet>
        )}

        {section === 'build' && (
          <Sheet
            title="Construction yard"
            context={location}
            icon={<Art name="build" />}
            close={close}
          >
            <ConstructionView
              town={town}
              selected={selected}
              freePlots={freePlots}
              unavailable={unavailable}
              onChoose={(index) => {
                setSelected(index);
                setFocusPlot(index);
              }}
              onBuild={(kind, site) =>
                void act(
                  { type: 'build', kind, plot: site, district: district.id },
                  () => {
                    setFocusPlot(site);
                    close();
                  },
                )
              }
              onExplore={() => show('districts')}
            />
          </Sheet>
        )}

        {section === 'stock' && (
          <Sheet
            title="Town storage"
            context={`${format.format(Object.values(town.inventory).reduce((sum, n) => sum + n, 0))} goods in stock`}
            icon={<Art name="stock" />}
            close={close}
          >
            <StorageView
              inventory={town.inventory}
              unavailable={unavailable}
              onFind={findGoods}
              onSell={(good) => void act({ type: 'sell', good, quantity: 1 })}
            />
          </Sheet>
        )}

        {(section === 'orders' || section === 'crew') && (
          <Sheet
            title="Village board"
            context={section === 'crew' ? 'Riverbend' : location}
            icon={<Art name="orders" />}
            close={close}
          >
            <nav className="village-board-views" aria-label="Village board">
              <button
                aria-pressed={section === 'orders'}
                onClick={() => show('orders')}
              >
                <UsersRound size={16} /> Neighbors
              </button>
              <button
                aria-pressed={section === 'crew'}
                onClick={() => show('crew')}
              >
                <ClipboardList size={16} /> Crew shifts
              </button>
            </nav>
            {section === 'orders' ? (
              <>
                {tradeBoard && (
                  <CharterSummary
                    board={tradeBoard}
                    onOpen={() => show('charter')}
                  />
                )}
                <div className="wb-order-list">
                  {orders.map((order) => (
                    <article key={order.id} className="wb-order-row">
                      <div className="wb-order-heading">
                        <ResidentPortrait resident={order.resident} />
                        <div>
                          <small>
                            {order.resident} · {getResidentRequest(order).role}
                          </small>
                          <h3>{order.title}</h3>
                        </div>
                        <button
                          className={`wb-pin${pinned?.id === order.id ? ' is-pinned' : ''}`}
                          aria-pressed={pinned?.id === order.id}
                          aria-label={`Pin ${order.title}`}
                          onClick={() => pinOrder(order)}
                        >
                          <Flag size={16} />
                        </button>
                      </div>
                      <p className="resident-voice">
                        “{getResidentRequest(order).invitation}”
                      </p>
                      <ResidentSpeech
                        resident={order.resident}
                        line={getResidentRequest(order).invitation}
                        sound={sound}
                      />
                      <Ingredients
                        needs={order.needs}
                        inventory={town.inventory}
                      />
                      <ParcelCredit
                        offer={order}
                        request={town.orders[order.slot]}
                      />
                      <div className="wb-order-bottom">
                        <Rewards order={order} />
                        {orderAction(order)}
                      </div>
                    </article>
                  ))}
                </div>
                {!tradeBoard && (
                  <CharterSummary
                    board={null}
                    onOpen={() => show('districts')}
                  />
                )}
              </>
            ) : (
              <>
                {district.id !== 0 && (
                  <button
                    className="wb-crew-travel"
                    onClick={() => void act({ type: 'visit', district: 0 })}
                    disabled={unavailable}
                  >
                    <Compass size={16} /> Visit Riverbend{' '}
                    <ArrowRight size={15} />
                  </button>
                )}
                <Suspense fallback={<output>Opening crew shifts…</output>}>
                  <ShiftBoard town={town} busy={unavailable} onAction={act} />
                </Suspense>
              </>
            )}
          </Sheet>
        )}

        {section === 'charter' && (
          <Sheet
            title="Regional trade charters"
            context="Village board"
            icon={<Art name="districts" />}
            close={close}
          >
            {tradeBoard ? (
              <TradeCharters
                now={now}
                onCollect={(index) => collectPlot(index, true)}
                town={town}
                board={tradeBoard}
                busy={unavailable}
                onAccept={(id) => void act({ type: 'acceptCharter', id })}
                onCancel={(id) => void act({ type: 'cancelCharter', id })}
                onDispatch={(id, investment) =>
                  void act({ type: 'dispatchCharter', id, investment })
                }
                onVisit={(stop: TradeStop) =>
                  findGoods(stop.good, stop.district)
                }
              />
            ) : (
              <button className="wb-primary" onClick={() => show('districts')}>
                Explore neighboring districts
                <ArrowRight size={16} />
              </button>
            )}
          </Sheet>
        )}

        {section === 'region' && region && (
          <Sheet
            title="Regional atlas"
            context="Willowbrook"
            icon={<Art name="districts" />}
            close={close}
          >
            <RegionalAtlas
              region={region}
              town={town}
              busy={unavailable}
              onGoal={visitGoal}
              onViewWork={viewWork}
              onCommission={(kind) =>
                void act({
                  type: 'commissionWork',
                  chapter: region.chapter,
                  kind,
                })
              }
            />
            <RegionalNetwork town={town} />
          </Sheet>
        )}

        {section === 'districts' && (
          <Sheet
            title="District atlas"
            context="Willowbrook"
            icon={<Art name="districts" />}
            close={close}
          >
            {away > 0 && (
              <AtlasReturn
                town={town}
                now={now}
                away={away}
                onVisit={(id, index) => {
                  const owner = town.districts[id];
                  const plot = owner.plots[index];
                  if (plot) inspectSource({ district: owner, index, plot });
                }}
              />
            )}
            {region && (
              <RegionalEntry region={region} onOpen={() => show('region')} />
            )}
            <DistrictDirectory
              districts={town.districts}
              activeDistrict={district.id}
              disabled={unavailable}
              now={now}
              onVisit={exploreDistrict}
            />
            <div className="wb-next">
              <Image
                unoptimized
                loading="eager"
                decoding="async"
                width={280}
                height={130}
                alt=""
                className="wb-next-art"
                src={`/town/atlas/${terrainArt(nextDistrict % 4)}.webp`}
              />
              <div className="wb-small-label">
                <MapPin size={12} /> Neighboring district
              </div>
              <h3>{districtName(nextDistrict)}</h3>
              <p>
                Give this neighborhood its own meeting place. It comes with an
                empty green, six plots and a first harvest.{' '}
                {districtSpecialty(nextDistrict) && (
                  <>
                    {GOODS[districtSpecialty(nextDistrict)!]} production is 25%
                    faster here.
                  </>
                )}
              </p>
              <button
                className="wb-primary"
                disabled={unavailable || town.coins < costToExpand}
                onClick={() => void act({ type: 'expand' }, arriveInDistrict)}
              >
                Claim district
                <span>
                  <Art name="coin" />
                  {format.format(costToExpand)}
                </span>
              </button>
              {town.coins < costToExpand && (
                <small>
                  Earn {format.format(costToExpand - town.coins)} more coins to
                  claim.
                </small>
              )}
            </div>
            <button className="wb-civic-link" onClick={() => show('civic')}>
              <Flag size={17} />
              <span>
                <b>{location} town works</b>
                <small>Fund a community landmark</small>
              </span>
              <ChevronRight size={16} />
            </button>
          </Sheet>
        )}

        {section === 'commons' && (
          <Sheet
            title={
              commons.place
                ? commons.chapter.venues[commons.place.kind].name
                : 'The village green'
            }
            context={location}
            icon={<Leaf />}
            close={close}
          >
            <CommonsView
              location={location}
              commons={commons}
              busy={unavailable}
              stock={town.inventory[commons.chapter.good]}
              prepareLabel={greenStep?.label}
              onPrepare={() => greenStep && runStep(greenStep)}
              onOpen={openGreen}
              onVisit={visitGreen}
              trailRemaining={trail.remaining}
              outing={
                venueOuting
                  ? {
                      title: venueOuting.title,
                      active: Boolean(journal.active),
                    }
                  : undefined
              }
              onActivity={(activity) => {
                if (activity === 'trail') startHunt();
                else if (activity === 'gathering') show('gathering');
                else if (activity === 'neighbors') show('orders');
                else if (activity === 'outing' && venueOuting) {
                  if (journal.active) show('journal');
                  else
                    void act(
                      { type: 'startOuting', id: venueOuting.id },
                      () => {
                        setGuide(null);
                        close();
                      },
                    );
                } else if (activity === 'bread' || activity === 'apples') {
                  inspectSource(
                    supplier(activity, district.id) ?? supplier(activity),
                  );
                }
              }}
            />
          </Sheet>
        )}

        {section === 'gathering' && (
          <Sheet
            title="District gatherings"
            context={location}
            icon={
              <GatheringArt
                kind={gathering.active ?? gathering.choices[0]}
                className="wb-art"
              />
            }
            close={close}
          >
            <RegionalNetwork town={town} />
            <GatheringView
              gathering={gathering}
              inventory={town.inventory}
              onIngredient={(good) => findGoods(good)}
              district={district}
              now={now}
              busy={unavailable}
              onHost={(kind) =>
                void act(
                  {
                    type: 'hostGathering',
                    district: district.id,
                    round: gathering.round,
                    kind,
                  },
                  close,
                )
              }
              onPlot={(index) => {
                const plot = district.plots[index];
                if (plot?.readyAt != null && plot.readyAt <= now) {
                  collectPlot(index, true);
                  return;
                }
                selectPlot(index);
              }}
            />
          </Sheet>
        )}

        {section === 'civic' && (
          <Sheet
            title="Town works"
            context={location}
            icon={<Flag />}
            close={close}
          >
            <CivicProject
              town={town}
              busy={unavailable}
              onFund={() =>
                void act({
                  type: 'fundProject',
                  district: district.id,
                  stage: district.civicStage + 1,
                })
              }
            />
          </Sheet>
        )}

        {section === 'ferry' && town.journal.ferry && (
          <Sheet
            title="The lost landing"
            context="Iona’s ferry"
            close={() => setSection(ferryReturn)}
          >
            <FerryTrip
              ferry={town.journal.ferry}
              busy={unavailable}
              onChart={(mark) => void act({ type: 'chartLanding', mark })}
              onLeave={() => setSection(ferryReturn)}
            />
          </Sheet>
        )}
        {section === 'journal' && (
          <Sheet
            title="Maya’s journal"
            context={location}
            icon={<BookOpen />}
            close={close}
          >
            <Suspense fallback={<output>Opening Maya’s journal…</output>}>
              <MayaJournal
                journal={journal}
                collectsNow={collectsNow}
                needsLoaf={needsLoaf}
                busy={unavailable}
                onAction={(action) =>
                  void act(
                    action,
                    action.type === 'startOuting'
                      ? () => setGuide(null)
                      : undefined,
                  )
                }
                onStep={(step) => {
                  setGuide(null);
                  journalStep(step);
                }}
                onFerry={openFerry}
              />
            </Suspense>
            <section className="maya-journal-trail">
              <div>
                <PawPrint size={23} />
                <h3>Mochi’s trail</h3>
              </div>
              <p>
                {trail.remaining
                  ? `Finish ${trail.remaining} more town ${trail.remaining === 1 ? 'job' : 'jobs'} to pick up another scent.`
                  : 'Mochi’s nose is twitching. Read the clue and choose where to look.'}
              </p>
              {trail.lastName && (
                <small>
                  Last find · {trail.lastName} · {town.trail.finds}{' '}
                  {town.trail.finds === 1 ? 'discovery' : 'discoveries'}
                </small>
              )}
              {!trail.remaining && (
                <button className="wb-primary" onClick={startHunt}>
                  Follow a scent <PawPrint size={15} />
                </button>
              )}
            </section>
          </Sheet>
        )}

        {(section === 'settings' || section === 'account') && (
          <Sheet
            title="Town settings"
            context={`Level ${level.level} · ${format.format(level.current)} / ${format.format(level.required)} XP`}
            icon={<Settings />}
            close={close}
          >
            <div className="wb-setting-row">
              <Headphones size={20} />
              <span>
                <b>Game sounds</b>
                <small>
                  Resident voices, district ambience and action sounds
                </small>
              </span>
              <button
                role="switch"
                aria-checked={sound}
                aria-label="Game sounds"
                className="wb-switch"
                onClick={() => preference('sound', !sound)}
              >
                <i />
              </button>
            </div>
            <div className="wb-setting-row">
              <Leaf size={20} />
              <span>
                <b>World animations</b>
                <small>Ambient movement on the map</small>
              </span>
              <button
                role="switch"
                aria-checked={motion}
                aria-label="World animations"
                className="wb-switch"
                onClick={() => preference('motion', !motion)}
              >
                <i />
              </button>
            </div>
            <Suspense fallback={<output>Opening town saves…</output>}>
              <SaveTransfer town={town} restore={restore} />
              <PlayerAccount
                town={town}
                restore={restore}
                focusOnOpen={section === 'account'}
              />
            </Suspense>
            <div className="wb-guide">
              <h3>Playing Willowbrook</h3>
              <p>
                <Sprout size={16} />
                Help each neighborhood make a place to meet. In Riverbend, bring
                Bea wheat for supper, then choose a community kitchen or lantern
                garden.
              </p>
              <p>
                <Flag size={16} />
                Visit the place you opened and choose a neighbor to spend time
                with. The town remembers what they did together.
              </p>
              <p>
                <Hand size={16} />
                Tap a path or use WASD to walk Maya. Drag to explore. Town tools
                holds your inventory, village board and building plans. Keys 1–5
                open those tools. Press 6 for crew shifts.
              </p>
            </div>
          </Sheet>
        )}

        <output className="wb-announcer" aria-live="polite" aria-atomic="true">
          {!section && toast && (
            <span
              key={toast.id}
              className={`wb-toast${toast.ok ? '' : ' wb-toast-error'}`}
            >
              {toast.ok ? <Check size={15} /> : <Flag size={15} />}{' '}
              {toast.message}
            </span>
          )}
        </output>
      </main>
    </Feedback.Provider>
  );
}

export default TownGame;
