'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import Image from 'next/image';
import { GameRouteLink } from '@/components/game-route-link';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUp,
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
  LockKeyhole,
  MapPin,
  Minus,
  PawPrint,
  Route,
  Plus,
  Settings,
  Sprout,
  Timer,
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
  productionDuration,
  currentCycleDuration,
  irrigationBonus,
  irrigationBonusAt,
  salePrice,
  upgradeCost,
  type ActionResult,
  type Basket,
  type BuildingKind,
  type District,
  type Good,
  type Order,
  type Plot,
  type Town,
  type TownAction,
  type TradeStop,
} from '@/lib/town/simulation';
import { useTown } from '@/lib/town/use-town';
import { terrainArt } from '@/lib/town/landscape';
import { createTownSound, type TownSoundCue } from '@/lib/town/sound';
import TownMap from './TownMap';
import { SaveTransfer } from './SaveTransfer';
import { CharterSummary, TradeCharters } from './TradeCharters';
import { CivicProject } from './CivicProject';
import { AtlasReturn, useReturnVisit } from './AtlasReturn';
import { DistrictDirectory } from './DistrictDirectory';
import {
  RegionalAtlas,
  RegionalEntry,
  RegionalNetwork,
  type RegionalGoal,
} from './RegionalAtlas';
import { GatheringArt, GatheringView } from './GatheringView';
import './town.css';

type Section =
  | 'build'
  | 'stock'
  | 'orders'
  | 'districts'
  | 'plot'
  | 'settings'
  | 'civic'
  | 'gathering'
  | 'charter'
  | 'region';
const tools = [
  { section: 'build', label: 'Build' },
  { section: 'stock', label: 'Storage' },
  { section: 'orders', label: 'Orders' },
  { section: 'districts', label: 'Explore' },
  { section: 'gathering', label: 'Gatherings' },
] as const;
const actionCues: Partial<Record<TownAction['type'], TownSoundCue>> = {
  collect: 'collect',
  deliver: 'deliver',
  sell: 'deliver',
  build: 'build',
  upgrade: 'build',
  fundProject: 'build',
  commissionWork: 'build',
  expand: 'build',
  hostGathering: 'gathering',
  acceptCharter: 'open',
  cancelCharter: 'open',
  dispatchCharter: 'deliver',
  produce: 'open',
  visit: 'open',
};
const buildings = Object.keys(BUILDINGS) as BuildingKind[];
const goods = Object.keys(GOODS) as Good[];
const unitOfGood: Record<Good, string> = {
  wheat: 'wheat',
  apples: 'apple',
  bread: 'loaf of bread',
  milk: 'milk',
  cheese: 'cheese',
};
const format = new Intl.NumberFormat('en-US');
const producerFor = (good: Good) =>
  buildings.find((kind) => BUILDINGS[kind].good === good)!;

const Feedback = createContext('');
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

function Art({ name, className = '' }: { name: string; className?: string }) {
  return (
    <Image
      unoptimized
      width={80}
      height={80}
      aria-hidden="true"
      alt=""
      draggable={false}
      className={`wb-art ${className}`}
      src={`/town/ui/${name}.webp`}
    />
  );
}

const portraitNames = new Set([
  'Maya',
  'Otis',
  'Alma',
  'June',
  'Hazel',
  'Theo',
  'Bea',
]);
function ResidentPortrait({ resident }: { resident: string }) {
  if (portraitNames.has(resident)) {
    return <Art name={resident.toLowerCase()} className="wb-portrait" />;
  }
  return <span className="wb-monogram">{resident[0]}</span>;
}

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

function Ingredients({
  needs,
  inventory,
}: {
  needs: Basket;
  inventory: Record<Good, number>;
}) {
  return (
    <div className="wb-ingredients">
      {(Object.keys(needs) as Good[]).map((good) => {
        const needed = needs[good] ?? 0;
        const enough = inventory[good] >= needed;
        return (
          <div key={good}>
            <span className="wb-item-art">
              <Art name={good} />
            </span>
            <b>{GOODS[good]}</b>
            <span
              className={enough ? 'wb-quantity wb-complete' : 'wb-quantity'}
            >
              {inventory[good]} / {needed}
            </span>
            {enough && <Check size={13} aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}

function Sheet({
  title,
  context,
  icon,
  close,
  children,
}: {
  title: string;
  context?: string;
  icon?: ReactNode;
  close: () => void;
  children: ReactNode;
}) {
  const feedback = useContext(Feedback);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    const trigger = document.activeElement;
    if (node && !node.open) node.showModal();
    return () => {
      node?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="wb-sheet"
      ref={ref}
      aria-labelledby="wb-dialog-title"
      closedby="any"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="wb-sheet-head">
        {icon && <span className="wb-sheet-icon">{icon}</span>}
        <div>
          {context && <div className="wb-small-label">{context}</div>}
          <h2 id="wb-dialog-title">{title}</h2>
        </div>
        <button className="wb-close" aria-label="Close panel" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <div className="wb-sheet-body">
        {children}
        <output className="wb-panel-feedback" aria-live="polite">
          {feedback}
        </output>
      </div>
    </dialog>
  );
}

function plotStatus(
  plot: Plot,
  district: District,
  now: number,
  inventory: Record<Good, number>,
) {
  if (plot.readyAt === null)
    return canAfford(inventory, productionInputs(plot, district))
      ? 'Ready to start'
      : 'Needs ingredients';
  if (plot.readyAt <= now) return 'Ready to collect';
  return `Ready in ${Math.ceil((plot.readyAt - now) / 1000)}s`;
}

function useRegionSummary(town: Town) {
  return useMemo(
    () => ({ region: getRegion(town), residents: population(town) }),
    [town],
  );
}

function TownGame() {
  const { town, ready, now, perform, restore, saveWarning } = useTown();
  const away = useReturnVisit(ready, town.generation);
  const [section, setSection] = useState<Section | null>(null);
  const [selected, setSelected] = useState(0);
  const [orderSlot, setOrderSlot] = useState(0);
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
  const audio = useRef<ReturnType<typeof createTownSound> | null>(null);
  const district = town.districts[town.activeDistrict];
  const freePlots = district.plots.flatMap((plot, index) =>
    plot ? [] : [index],
  );
  const level = levelProgress(town.xp);
  const orders = getOrders(town);
  const ticket = orders[orderSlot] ?? orders[0];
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

  function show(next: Section) {
    playCue('open');
    if (next === 'build') setSelected(freePlots[0] ?? 0);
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
        !ready
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))
      )
        return;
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

  async function act(
    action: TownAction,
    after?: (result: ActionResult) => void,
  ) {
    if (working.current || !ready) return;
    working.current = true;
    playCue();
    setBusy(true);
    try {
      const result = await perform(action);
      setToast((previous) => ({
        id: (previous?.id ?? 0) + 1,
        origin: section,
        ...result,
      }));
      if (result.ok) {
        const cue = actionCues[action.type];
        if (cue) audio.current?.play(cue);
        after?.(result);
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

  function findGoods(good: Good, restrictedDistrict?: number) {
    inspectSource(supplier(good, restrictedDistrict));
  }

  function orderAction(order: Order) {
    const missing = (Object.keys(order.needs) as Good[]).find(
      (good) => town.inventory[good] < (order.needs[good] ?? 0),
    );
    if (!missing)
      return (
        <button
          className="wb-primary"
          disabled={unavailable}
          onClick={() =>
            void act({ type: 'deliver', slot: order.slot, id: order.id })
          }
        >
          Deliver order
          <ArrowRight size={16} />
        </button>
      );
    const source = supplier(missing);
    const ready = source?.plot.readyAt != null && source.plot.readyAt <= now;
    const local = source?.district.id === district.id;
    const amount =
      source && ready ? productionAmount(source.plot, source.district, now) : 0;
    const reserved =
      source && ready ? reservedForCharter(source.plot, source.district) : 0;
    const fullyReserved = reserved > 0 && reserved === amount;
    const good = GOODS[missing].toLowerCase();
    let label = `Visit ${BUILDINGS[producerFor(missing)].name.toLowerCase()}`;
    if (source && !local)
      label = `Visit ${districtName(source.district.id)} for ${good}`;
    else if (source && ready) {
      const verb = Object.keys(BUILDINGS[source.plot.kind].inputs).length
        ? 'Collect'
        : 'Harvest';
      label = fullyReserved
        ? `Load ${amount} ${good} for charter`
        : `${verb} ${amount} ${good}`;
    }
    const button = (
      <button
        className="wb-primary"
        disabled={unavailable}
        onClick={() =>
          source && ready && local
            ? collectPlot(source.index, true)
            : inspectSource(source)
        }
      >
        {label}
        <ArrowRight size={16} />
      </button>
    );
    if (!reserved) return button;
    return (
      <div className="wb-order-allocation">
        <small>
          {fullyReserved
            ? `Charter reserves all ${amount} ${good}. ${order.resident} still needs ${(order.needs[missing] ?? 0) - town.inventory[missing]}.`
            : `${reserved} of ${amount} for charter cargo`}
        </small>
        {button}
        {fullyReserved && (
          <button className="wb-review-charter" onClick={() => show('charter')}>
            Review charter
          </button>
        )}
      </div>
    );
  }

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

  function exploreDistrict(id: number) {
    const finish = () => {
      setFocusPlot(null);
      setViewKey((key) => key + 1);
      close();
    };
    if (id === district.id) finish();
    else void act({ type: 'visit', district: id }, finish);
  }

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

  function plotPanel(plot: Plot) {
    const recipe = BUILDINGS[plot.kind];
    const nextDuration = productionDuration(plot, district);
    const duration =
      plot.readyAt != null
        ? currentCycleDuration(plot, district)
        : nextDuration;
    const available = plot.readyAt !== null && plot.readyAt <= now;
    const idle = plot.readyAt === null;
    const progress = idle
      ? 0
      : Math.min(1, Math.max(0, 1 - (plot.readyAt! - now) / duration));
    const inputs = productionInputs(plot, district);
    const missing = (Object.keys(inputs) as Good[]).find(
      (good) => town.inventory[good] < (inputs[good] ?? 0),
    );
    const cost = upgradeCost(plot);
    const baseYield = productionAmount(plot);
    const training =
      district.trainedGood === recipe.good ? district.trainingRank : 0;
    const irrigation = irrigationBonus(plot, now);
    const bonusAt = irrigationBonusAt(plot);
    const gatheringBonus =
      productionAmount(plot, district, now) - baseYield - training - irrigation;
    const allocation = cargoForHarvest(
      town,
      district.id,
      recipe.good,
      productionAmount(plot, district, now),
    );
    return (
      <>
        <div className="wb-producer">
          <Image
            unoptimized
            width={180}
            height={140}
            className="wb-building-art"
            src={`/town/${plot.kind}.webp`}
            alt=""
          />
          <div>
            <span className="wb-tag">
              <Sprout size={12} />
              Level {plot.level}
            </span>
            <p>{recipe.description}</p>
            <div className="wb-line">
              <Timer size={13} />
              {Math.ceil(nextDuration / 1000)}s for the next batch
            </div>
          </div>
        </div>
        <div className="wb-production">
          <div>
            <b>{plotStatus(plot, district, now, town.inventory)}</b>
            <span>
              {productionAmount(plot, district, now)}{' '}
              {GOODS[recipe.good].toLowerCase()}
            </span>
          </div>
          <div className="wb-progress">
            <i style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        {bonusAt != null && (
          <p className="wb-trade-note">
            <Sprout size={13} />
            {irrigation
              ? `Canal water added 1 extra ${unitOfGood[recipe.good]} to this harvest.`
              : `Leave this irrigated batch for ${Math.max(1, Math.ceil((bonusAt - now) / 1000))}s to gain 1 extra ${unitOfGood[recipe.good]}.`}
          </p>
        )}
        {district.platform?.mode === 'express' && (
          <p className="wb-trade-note">
            <Route size={13} />
            Express platform shortens new batches by{' '}
            {district.platform.tier * 10}%.
          </p>
        )}
        {district.network.water > 0 && !Object.keys(recipe.inputs).length && (
          <p className="wb-trade-note">
            <Sprout size={13} />
            One stored water shortens the next growing cycle by 40%.
          </p>
        )}
        {district.network.supplies > 0 &&
          Object.keys(recipe.inputs).length > 0 && (
            <p className="wb-trade-note">
              <Flag size={13} />
              One guild supply replaces an ingredient in the next batch.
            </p>
          )}
        {training > 0 && (
          <p className="wb-trade-note">
            <Flag size={13} />
            Regional training adds {training} per batch.
          </p>
        )}
        {allocation.cargo > 0 && (
          <p className="wb-trade-note">
            <Flag size={13} />
            <span>
              {allocation.cargo} from this batch will load your trade charter.
              {allocation.platformCargo > 0 && (
                <> Local partners supply {allocation.platformCargo} more.</>
              )}
            </span>
          </p>
        )}
        {idle && <Ingredients needs={inputs} inventory={town.inventory} />}
        {available ? (
          <button
            className="wb-primary"
            disabled={unavailable}
            onClick={() => collectPlot(selected, true)}
          >
            Collect {productionAmount(plot, district, now)}{' '}
            {GOODS[recipe.good].toLowerCase()}
            <ArrowDownToLine size={16} />
          </button>
        ) : idle ? (
          <button
            className="wb-primary"
            disabled={unavailable}
            onClick={() =>
              missing
                ? findGoods(missing)
                : void act(
                    { type: 'produce', plot: selected, district: district.id },
                    close,
                  )
            }
          >
            {missing
              ? `Find ${GOODS[missing].toLowerCase()}`
              : `Make ${GOODS[recipe.good].toLowerCase()}`}
            <ArrowRight size={16} />
          </button>
        ) : (
          <p className="wb-note">
            The next batch will be ready in{' '}
            {Math.ceil((plot.readyAt! - now) / 1000)} seconds.
          </p>
        )}
        <div className="wb-upgrade">
          <div>
            <b>Upgrade to level {plot.level + 1}</b>
            <small>
              Base yield {baseYield} → {baseYield + 1} per batch.
              {training > 0 ? ` Regional training adds ${training}.` : ''}
              {gatheringBonus > 0
                ? ` The gathering adds ${gatheringBonus}.`
                : ''}
            </small>
          </div>
          <button
            className="wb-price"
            disabled={unavailable || town.coins < cost}
            aria-label={`Upgrade for ${cost} coins`}
            onClick={() =>
              void act({
                type: 'upgrade',
                plot: selected,
                district: district.id,
              })
            }
          >
            <ArrowUp size={13} />
            <Art name="coin" />
            {cost}
          </button>
        </div>
      </>
    );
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
      >
        <TownMap
          town={town}
          districtIndex={district.id}
          now={now}
          onSelectPlot={selectPlot}
          onSelectCivic={() => setSection('civic')}
          onSelectTrade={() => setSection('charter')}
          onSelectRegion={() => setSection('region')}
          onSelectGathering={() => setSection('gathering')}
          harvestReward={harvestReward}
          zoom={zoom}
          resetViewKey={viewKey}
          reducedMotion={!motion}
          focusedPlot={focusPlot}
          focusedWork={focus?.kind === 'work' ? focus.request : null}
        />
        <div className="wb-edge" aria-hidden="true" />
        <header className="wb-top">
          <div className="wb-brand">
            <Art name="crest" />
            <div>
              <h1>Willowbrook</h1>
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
            <button
              className="wb-setting-btn"
              aria-label="Town settings"
              onClick={() => show('settings')}
            >
              <Settings size={20} />
            </button>
          </div>
        </header>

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
              <ParcelCredit offer={ticket} request={town.orders[ticket.slot]} />
              {orderAction(ticket)}
            </div>
          )}
          {!folded && (
            <div className="wb-ticket-body" id="wb-ticket-body">
              <div className="wb-resident">
                <ResidentPortrait resident={ticket.resident} />
                <div>
                  <small>From {ticket.resident}</small>
                  <h2>{ticket.title}</h2>
                </div>
              </div>
              <Ingredients needs={ticket.needs} inventory={town.inventory} />
              <div className="wb-ticket-reward">
                <small>Reward</small>
                <Rewards order={ticket} />
              </div>
              <ParcelCredit offer={ticket} request={town.orders[ticket.slot]} />
              {orderAction(ticket)}
            </div>
          )}
        </aside>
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
          <button onClick={() => show('districts')} title="Explore districts">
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
        <nav className="wb-tools" aria-label="Town tools">
          {tools.map((tool, i) => (
            <button
              key={tool.section}
              onClick={() => show(tool.section)}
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
            {plotPanel(currentPlot)}
          </Sheet>
        )}

        {section === 'build' && (
          <Sheet
            title="Construction yard"
            context={location}
            icon={<Art name="build" />}
            close={close}
          >
            {freePlots.length > 0 ? (
              <>
                <label className="wb-site-label">
                  Building site
                  <select
                    value={
                      freePlots.includes(selected) ? selected : freePlots[0]
                    }
                    onChange={(e) => {
                      setSelected(Number(e.target.value));
                      setFocusPlot(Number(e.target.value));
                    }}
                  >
                    {freePlots.map((id) => (
                      <option value={id} key={id}>
                        Plot {id + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="wb-catalog">
                  {buildings.map((kind) => {
                    const entry = BUILDINGS[kind];
                    const locked = level.level < entry.level;
                    return (
                      <div className="wb-build-row" key={kind}>
                        <Image
                          unoptimized
                          width={72}
                          height={60}
                          className="wb-build-img"
                          src={`/town/${kind}.webp`}
                          alt=""
                        />
                        <div>
                          <b>{entry.name}</b>
                          <small>
                            {entry.yield} {GOODS[entry.good].toLowerCase()} ·{' '}
                            {Math.ceil(
                              productionDuration(
                                { kind, level: 1, readyAt: null },
                                district,
                                false,
                              ) / 1000,
                            )}
                            s
                          </small>
                        </div>
                        <button
                          className="wb-price"
                          disabled={
                            unavailable || locked || town.coins < entry.cost
                          }
                          aria-label={
                            locked
                              ? `Lv. ${entry.level} unlocks ${entry.name}`
                              : `Build ${entry.name} for ${entry.cost} coins`
                          }
                          onClick={() => {
                            const site = freePlots.includes(selected)
                              ? selected
                              : freePlots[0];
                            void act(
                              {
                                type: 'build',
                                kind,
                                plot: site,
                                district: district.id,
                              },
                              () => {
                                setFocusPlot(site);
                                close();
                              },
                            );
                          }}
                        >
                          {locked ? (
                            <>
                              <LockKeyhole size={13} />
                              Lv. {entry.level}
                            </>
                          ) : (
                            <>
                              <Art name="coin" />
                              {entry.cost}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p className="wb-note">
                  Buildings add residents and produce goods for the order board.
                </p>
              </>
            ) : (
              <>
                <p>
                  Every plot in {location} is in use. Open a neighboring
                  district for more building space.
                </p>
                <button
                  className="wb-primary"
                  onClick={() => show('districts')}
                >
                  Explore districts
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </Sheet>
        )}

        {section === 'stock' && (
          <Sheet
            title="Town storage"
            context={`${format.format(Object.values(town.inventory).reduce((sum, n) => sum + n, 0))} goods in stock`}
            icon={<Art name="stock" />}
            close={close}
          >
            <div className="wb-stock-grid">
              {goods.map((good) => {
                const kind = producerFor(good);
                return (
                  <div className="wb-stock-card" key={good}>
                    <button
                      className="wb-stock-item"
                      onClick={() => findGoods(good)}
                      title="Manage the building that produces this good."
                    >
                      <span className="wb-stock-count">
                        {format.format(town.inventory[good])}
                      </span>
                      <Art name={good} />
                      <b>{GOODS[good]}</b>
                      <small>{BUILDINGS[kind].name}</small>
                    </button>
                    <button
                      className="wb-sell"
                      disabled={unavailable || town.inventory[good] === 0}
                      aria-label={`Sell 1 for ${salePrice(good)} coins · ${GOODS[good]}`}
                      onClick={() =>
                        void act({ type: 'sell', good, quantity: 1 })
                      }
                    >
                      Sell 1 for <Art name="coin" />
                      {salePrice(good)}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="wb-note">
              Select a good to find its producer, or sell surplus stock for
              coins.
            </p>
          </Sheet>
        )}

        {section === 'orders' && (
          <Sheet
            title="Order board"
            context={`${town.delivered} delivered`}
            icon={<Art name="orders" />}
            close={close}
          >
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
                      <small>From {order.resident}</small>
                      <h3>{order.title}</h3>
                    </div>
                    <button
                      className={`wb-pin${orderSlot === order.slot ? ' is-pinned' : ''}`}
                      aria-pressed={orderSlot === order.slot}
                      aria-label={`Pin ${order.title}`}
                      onClick={() => {
                        setOrderSlot(order.slot);
                        setFolded(false);
                        close();
                      }}
                    >
                      <Flag size={16} />
                    </button>
                  </div>
                  <Ingredients needs={order.needs} inventory={town.inventory} />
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
              <CharterSummary board={null} onOpen={() => show('districts')} />
            )}
          </Sheet>
        )}

        {section === 'charter' && (
          <Sheet
            title="Regional trade charters"
            context="Order board"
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
                Claim six plots and a first harvest.{' '}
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
                onClick={() =>
                  void act({ type: 'expand' }, () => {
                    setFocusPlot(null);
                    setViewKey((key) => key + 1);
                    close();
                  })
                }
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
            <button
              className="wb-civic-link"
              onClick={() => setSection('civic')}
            >
              <Flag size={17} />
              <span>
                <b>{location} town works</b>
                <small>Fund a community landmark</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <GameRouteLink className="wb-walk" href="/walk">
              <Art name="maya" />
              <span>
                <b>Walk with Maya &amp; Mochi</b>
                <small>Finish a city walk for 35 coins and 14 XP.</small>
              </span>
              <ArrowRight size={17} />
            </GameRouteLink>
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

        {section === 'settings' && (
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
                <small>District ambience and action sounds</small>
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
            <SaveTransfer town={town} restore={restore} />
            <div className="wb-guide">
              <h3>Playing Willowbrook</h3>
              <p>
                <Sprout size={16} />
                Tap a ready building to collect its batch. Select a growing
                building or visit its producer from Storage to manage upgrades.
              </p>
              <p>
                <Flag size={16} />
                Fill resident orders to earn coins and level up. Build or
                upgrade to increase production.
              </p>
              <p>
                <Hand size={16} />
                Drag to explore. Use the zoom controls for a closer look. Keys
                1–5 open the town tools.
              </p>
            </div>
            <GameRouteLink className="wb-subtle-link" href="/walk">
              <PawPrint size={15} />
              City walks with Maya &amp; Mochi
              <ArrowRight size={14} />
            </GameRouteLink>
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
