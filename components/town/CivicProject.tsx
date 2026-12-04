import { uiSprite } from '@/lib/town/town-art-assets';
import { ArrowRight, Check, Coins, Star } from 'lucide-react';
import {
  canAfford,
  districtName,
  getCivicProject,
  getLevel,
  GOODS,
  type Good,
  type Town,
} from '@/lib/town/town-state';

import { civicSprite } from '@/lib/town/scenery';
import { SpriteImage } from './SpriteImage';

export function CivicProject({
  town,
  busy,
  onFund,
}: {
  town: Town;
  busy: boolean;
  onFund: () => void;
}) {
  const district = town.districts[town.activeDistrict];
  const project = getCivicProject(town, district.id);
  const hasLevel = getLevel(town.xp) >= project.level;
  const enough =
    hasLevel &&
    town.coins >= project.cost &&
    canAfford(town.inventory, project.needs);
  return (
    <div className="wb-civic-card">
      <div className="wb-civic-illustration">
        <SpriteImage sprite={civicSprite(project.stage)} />
      </div>
      <div className="wb-small-label">Community project {project.stage}</div>
      <h3>{project.title}</h3>
      <p>{project.description}</p>
      <div className="wb-civic-costs">
        <span>
          <Coins size={16} /> {town.coins.toLocaleString()} / {project.cost}{' '}
          coins {town.coins >= project.cost && <Check size={14} />}
        </span>
        {(Object.keys(project.needs) as Good[]).map((good) => (
          <span key={good}>
            <SpriteImage
              width={460}
              height={460}
              sprite={uiSprite(good)}
              alt=""
            />
            {town.inventory[good]} / {project.needs[good]} {GOODS[good]}{' '}
            {town.inventory[good] >= (project.needs[good] ?? 0) && (
              <Check size={14} />
            )}
          </span>
        ))}
      </div>
      <p className="wb-civic-benefit">
        <Star size={16} />
        <span>
          Earn {project.xp} XP. Each harvest in {districtName(district.id)} will
          earn {project.harvestBonus} extra coins.
        </span>
      </p>
      <button
        className="wb-primary"
        disabled={busy || !enough}
        onClick={onFund}
      >
        {hasLevel
          ? enough
            ? 'Fund project'
            : 'Gather project supplies'
          : 'Opens at town level ' + project.level}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
