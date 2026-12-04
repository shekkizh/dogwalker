import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Flag, MapPin } from 'lucide-react';
import {
  districtName,
  districtSpecialty,
  expansionCost,
  GOODS,
  type District,
  type Town,
} from '@/lib/town/town-state';
import { terrainArt } from '@/lib/town/landscape';

import { TownArt as Art } from './TownArt';

const format = new Intl.NumberFormat('en-US');
const pageSize = 8;

function districtProduction(district: District, now: number) {
  const production = district.plots.flatMap((plot) =>
    plot?.readyAt == null ? [] : [plot.readyAt],
  );
  const ready = production.filter((deadline) => deadline <= now).length;
  if (ready) return `${ready} ${ready === 1 ? 'batch' : 'batches'} ready`;
  if (production.length)
    return `Next batch in ${Math.ceil((Math.min(...production) - now) / 1000)}s`;
  return 'Workshops are idle';
}

export function DistrictDirectory({
  town,
  onCivic,
  onExpand,
  disabled,
  now,
  onVisit,
}: {
  town: Town;
  onCivic: () => void;
  onExpand: () => void;
  disabled: boolean;
  now: number;
  onVisit: (id: number) => void;
}) {
  const { districts, activeDistrict } = town;
  const nextDistrict = districts.length;
  const specialty = districtSpecialty(nextDistrict);
  const costToExpand = expansionCost(town);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(() => Math.floor(activeDistrict / pageSize));
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? districts.filter((d) => districtName(d.id).toLowerCase().includes(term))
      : districts;
  }, [districts, query]);
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * pageSize;
  const visible = matches.slice(start, start + pageSize);
  return (
    <>
      {districts.length > pageSize && (
        <label className="wb-directory-search">
          Find a district
          <input
            type="search"
            value={query}
            placeholder="District name"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
      )}
      <div className="wb-district-list">
        {visible.map((item) => (
          <button
            key={item.id}
            onClick={() => onVisit(item.id)}
            disabled={disabled}
          >
            <Image
              unoptimized
              width={120}
              height={80}
              alt=""
              src={`/town/atlas/${terrainArt(item.terrain)}.webp`}
            />
            <span>
              <b>{districtName(item.id)}</b>
              <small>
                {item.plots.filter(Boolean).length} of {item.plots.length} plots
                in use · {districtProduction(item, now)}
              </small>
              {item.platform && (
                <small className="wb-trained">
                  {item.platform.mode === 'express' ? 'Express' : 'Cooperative'}{' '}
                  platform · Tier {item.platform.tier}
                </small>
              )}
              {item.trainedGood && (
                <small className="wb-trained">
                  {GOODS[item.trainedGood]} training +{item.trainingRank}
                </small>
              )}
            </span>
            {item.id === activeDistrict ? (
              <span className="wb-tag">Here</span>
            ) : (
              <ChevronRight size={16} />
            )}
          </button>
        ))}
      </div>
      {districts.length > pageSize && (
        <div className="wb-directory-pages">
          <button
            aria-label="Previous districts"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <output>
            {visible.length
              ? `${start + 1}–${start + visible.length} of ${matches.length} districts`
              : 'No matching districts'}
          </output>
          <button
            aria-label="Next districts"
            disabled={currentPage === lastPage}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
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
          Give this neighborhood its own meeting place. It comes with an empty
          green, six plots and a first harvest.{' '}
          {specialty && <>{GOODS[specialty]} production is 25% faster here.</>}
        </p>
        <button
          className="wb-primary"
          disabled={disabled || town.coins < costToExpand}
          onClick={onExpand}
        >
          Claim district
          <span>
            <Art name="coin" />
            {format.format(costToExpand)}
          </span>
        </button>
        {town.coins < costToExpand && (
          <small>
            Earn {format.format(costToExpand - town.coins)} more coins to claim.
          </small>
        )}
      </div>
      <button className="wb-civic-link" onClick={onCivic}>
        <Flag size={17} />
        <span>
          <b>{districtName(activeDistrict)} town works</b>
          <small>Fund a community landmark</small>
        </span>
        <ChevronRight size={16} />
      </button>
    </>
  );
}
