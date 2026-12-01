import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { districtName, GOODS, type District } from '@/lib/town/simulation';
import { terrainArt } from '@/lib/town/landscape';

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
  districts,
  activeDistrict,
  disabled,
  now,
  onVisit,
}: {
  districts: District[];
  activeDistrict: number;
  disabled: boolean;
  now: number;
  onVisit: (id: number) => void;
}) {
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
          <span role="status">
            {visible.length
              ? `${start + 1}–${start + visible.length} of ${matches.length} districts`
              : 'No matching districts'}
          </span>
          <button
            aria-label="Next districts"
            disabled={currentPage === lastPage}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </>
  );
}
