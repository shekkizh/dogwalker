import { SpriteImage } from './SpriteImage';
import { buildingSprite } from '@/lib/town/scenery';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUp,
  Flag,
  LockKeyhole,
  Route,
  Sprout,
  Timer,
} from 'lucide-react';
import {
  BUILDINGS,
  GOODS,
  canAfford,
  cargoForHarvest,
  currentCycleDuration,
  districtName,
  getLevel,
  irrigationBonus,
  irrigationBonusAt,
  productionAmount,
  productionDuration,
  productionInputs,
  salePrice,
  upgradeCost,
  type BuildingKind,
  type District,
  type Good,
  type Plot,
  type Town,
} from '@/lib/town/town-state';
import { Ingredients, unitOfGood } from './Ingredients';
import { TownArt as Art } from './TownArt';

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

export function ProducerView({
  town,
  plot,
  now,
  unavailable,
  onCollect,
  onFind,
  onProduce,
  onUpgrade,
}: {
  town: Town;
  plot: Plot;
  now: number;
  unavailable: boolean;
  onCollect: () => void;
  onFind: (good: Good) => void;
  onProduce: () => void;
  onUpgrade: () => void;
}) {
  const district = town.districts[town.activeDistrict];
  const recipe = BUILDINGS[plot.kind];
  const nextDuration = productionDuration(plot, district);
  const duration =
    plot.readyAt != null ? currentCycleDuration(plot, district) : nextDuration;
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
        <SpriteImage
          unoptimized
          width={180}
          height={140}
          className="wb-building-art"
          sprite={buildingSprite(plot.kind, district.terrain)}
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
          Express platform shortens new batches by {district.platform.tier * 10}
          %.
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
          onClick={onCollect}
        >
          Collect {productionAmount(plot, district, now)}{' '}
          {GOODS[recipe.good].toLowerCase()}
          <ArrowDownToLine size={16} />
        </button>
      ) : idle ? (
        <button
          className="wb-primary"
          disabled={unavailable}
          onClick={() => (missing ? onFind(missing) : onProduce())}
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
            {gatheringBonus > 0 ? ` The gathering adds ${gatheringBonus}.` : ''}
          </small>
        </div>
        <button
          className="wb-price"
          disabled={unavailable || town.coins < cost}
          aria-label={`Upgrade for ${cost} coins`}
          onClick={onUpgrade}
        >
          <ArrowUp size={13} />
          <Art name="coin" />
          {cost}
        </button>
      </div>
    </>
  );
}

export function ConstructionView({
  town,
  selected,
  freePlots,
  unavailable,
  onChoose,
  onBuild,
  onExplore,
}: {
  town: Town;
  selected: number;
  freePlots: number[];
  unavailable: boolean;
  onChoose: (index: number) => void;
  onBuild: (kind: BuildingKind, index: number) => void;
  onExplore: () => void;
}) {
  const district = town.districts[town.activeDistrict];
  const location = districtName(district.id);
  const level = getLevel(town.xp);
  const site = freePlots.includes(selected) ? selected : freePlots[0];
  return freePlots.length > 0 ? (
    <>
      <label className="wb-site-label">
        Building site
        <select
          value={site}
          onChange={(event) => onChoose(Number(event.target.value))}
        >
          {freePlots.map((id) => (
            <option value={id} key={id}>
              Plot {id + 1}
            </option>
          ))}
        </select>
      </label>
      <div className="wb-catalog">
        {(Object.keys(BUILDINGS) as BuildingKind[]).map((kind) => {
          const entry = BUILDINGS[kind];
          const locked = level < entry.level;
          return (
            <div className="wb-build-row" key={kind}>
              <SpriteImage
                unoptimized
                width={72}
                height={60}
                className="wb-build-img"
                sprite={buildingSprite(kind, district.terrain)}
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
                disabled={unavailable || locked || town.coins < entry.cost}
                aria-label={
                  locked
                    ? `Lv. ${entry.level} unlocks ${entry.name}`
                    : `Build ${entry.name} for ${entry.cost} coins`
                }
                onClick={() => onBuild(kind, site)}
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
        Buildings add residents and produce goods for the neighbors.
      </p>
    </>
  ) : (
    <>
      <p>
        Every plot in {location} is in use. Open a neighboring district for more
        building space.
      </p>
      <button className="wb-primary" onClick={onExplore}>
        Explore districts
        <ArrowRight size={16} />
      </button>
    </>
  );
}

const format = new Intl.NumberFormat('en-US');
export function StorageView({
  inventory,
  unavailable,
  onFind,
  onSell,
}: {
  inventory: Town['inventory'];
  unavailable: boolean;
  onFind: (good: Good) => void;
  onSell: (good: Good) => void;
}) {
  return (
    <>
      <div className="wb-stock-grid">
        {Object.values(BUILDINGS).map(({ good, name }) => {
          return (
            <div className="wb-stock-card" key={good}>
              <button
                className="wb-stock-item"
                onClick={() => onFind(good)}
                title="Manage the building that produces this good."
              >
                <span className="wb-stock-count">
                  {format.format(inventory[good])}
                </span>
                <Art name={good} />
                <b>{GOODS[good]}</b>
                <small>{name}</small>
              </button>
              <button
                className="wb-sell"
                disabled={unavailable || inventory[good] === 0}
                aria-label={`Sell 1 for ${salePrice(good)} coins · ${GOODS[good]}`}
                onClick={() => onSell(good)}
              >
                Sell 1 for <Art name="coin" />
                {salePrice(good)}
              </button>
            </div>
          );
        })}
      </div>
      <p className="wb-note">
        Select a good to find its producer, or sell surplus stock for coins.
      </p>
    </>
  );
}
