import type { ComponentProps } from 'react';
import {
  ChevronRight,
  Flag,
  Hand,
  Headphones,
  Leaf,
  Sailboat,
  Sprout,
} from 'lucide-react';
import { SaveTransfer } from './SaveTransfer';
import { PlayerAccount } from './PlayerAccount';

type Props = ComponentProps<typeof SaveTransfer> & {
  sound: boolean;
  motion: boolean;
  focusAccount: boolean;
  preference: (which: 'sound' | 'motion', enabled: boolean) => void;
};

export default function TownSettings({
  town,
  restore,
  reset,
  sound,
  motion,
  preference,
  focusAccount,
}: Props) {
  return (
    <>
      <div className="wb-setting-row">
        <Headphones size={20} />
        <span>
          <b>Game sounds</b>
          <small>Resident voices, district ambience and action sounds</small>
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
      {/* oxlint-disable-next-line next/no-html-link-for-pages -- vinext Link fails on production navigation between the two games. */}
      <a className="wb-setting-row" href="/">
        <Sailboat size={20} />
        <span>
          <b>Play The Last Ferry</b>
          <small>Your town and adventure save separately.</small>
        </span>
        <ChevronRight size={18} style={{ marginLeft: 'auto' }} />
      </a>
      <SaveTransfer town={town} restore={restore} reset={reset} />
      <PlayerAccount town={town} restore={restore} focusOnOpen={focusAccount} />
      <div className="wb-guide">
        <h3>Playing Willowbrook</h3>
        <p>
          <Sprout size={16} />
          Help each neighborhood make a place to meet. In Riverbend, bring Bea
          wheat for supper, then choose a community kitchen or lantern garden.
        </p>
        <p>
          <Flag size={16} />
          Meet both guests, then follow the next village invitation or return to
          your meeting place. Your visits are saved there.
        </p>
        <p>
          <Hand size={16} />
          Tap a path or use WASD to walk Maya. Drag to explore. Town tools holds
          your inventory, village board and building plans. Keys 1–5 open those
          tools. Press 6 for crew shifts.
        </p>
      </div>
    </>
  );
}
