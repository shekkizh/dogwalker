import { Check } from 'lucide-react';
import { GOODS, type Basket, type Good } from '@/lib/town/simulation';
import { TownArt as Art } from './TownArt';

export const unitOfGood: Record<Good, string> = {
  wheat: 'wheat',
  apples: 'apple',
  bread: 'loaf of bread',
  milk: 'milk',
  cheese: 'cheese',
};

export function Ingredients({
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
