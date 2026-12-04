'use client';

import { memo, useLayoutEffect, useRef } from 'react';
import { SpriteImage } from './SpriteImage';
import { crewCharacters } from '@/lib/town/characters';
import { spawnCharacter } from '@/lib/town/sprites';
import type { getCrewBoard } from '@/lib/town/crew';
import { crewSiteTarget } from '@/lib/town/hero-jobs';
import { planHeroRoute, sampleHeroRoute } from '@/lib/town/hero-route';
import { heroFootpaths, heroSitePoint } from '@/lib/town/hero-spots';
import type { Point } from '@/lib/town/paths';
import type { Town } from '@/lib/town/simulation';

const homes = { june: 'gathering', theo: 'station', bea: 'market' } as const;
type NeighborId = keyof typeof homes;
type Assignment = ReturnType<typeof getCrewBoard>['jobs'][number];

function Neighbor({
  id,
  definition,
  name,
  job,
  target,
  terrain,
  aspect,
  still,
}: {
  id: NeighborId;
  definition: (typeof crewCharacters)[NeighborId];
  name: string;
  job?: Assignment;
  target: Point;
  terrain: number;
  aspect: number;
  still: boolean;
}) {
  const actor = useRef<HTMLElement>(null);
  const foot = useRef(heroSitePoint(terrain, 0, homes[id]));
  const [x, y] = target;
  useLayoutEffect(() => {
    const el = actor.current!;
    const route = planHeroRoute(
      heroFootpaths[terrain],
      foot.current,
      [x, y],
      aspect,
      true,
    );
    const duration = Math.min(6500, route.length * 140);
    function draw(fraction: number) {
      const { point, facing } = sampleHeroRoute(route, fraction);
      foot.current = point;
      el.style.left = point[0] + '%';
      el.style.top = point[1] + '%';
      el.style.setProperty('--crew-depth', String(Math.round(point[1]) + 2));
      if (facing) el.style.setProperty('--crew-facing', String(facing));
    }
    if (still || duration < 1) {
      draw(1);
      return;
    }
    let frame = 0;
    let elapsed = 0;
    let last = performance.now();
    el.dataset.walking = 'true';
    draw(0);
    function step(now: number) {
      elapsed += now - last;
      last = now;
      draw(Math.min(1, elapsed / duration));
      if (elapsed < duration) frame = requestAnimationFrame(step);
      else delete el.dataset.walking;
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!document.hidden && elapsed < duration) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      delete el.dataset.walking;
      document.removeEventListener('visibilitychange', sync);
    };
  }, [x, y, terrain, aspect, still]);
  return (
    <figure
      className="wb-crew-neighbor"
      ref={actor}
      aria-label={name + (job ? ' · ' + job.title : ' · in Riverbend')}
      data-worker={id}
      data-shift={job ? (job.weatherHold ? 'held' : 'working') : undefined}
    >
      <div className="wb-crew-figure">
        <div className="wb-crew-film">
          <SpriteImage
            className="wb-crew-walk"
            sprite={definition.poses.walk}
          />
          {job && !job.weatherHold && (
            <SpriteImage
              className="wb-crew-work"
              sprite={definition.poses.work}
            />
          )}
        </div>
      </div>
      {job && (
        <details
          className="wb-crew-note"
          name="riverbend-workers"
          key={job.kind}
        >
          <summary
            className="wb-crew-name"
            aria-label={name + ' · ' + job.title}
          >
            {name}
            <small>{job.weatherHold ? 'Held' : job.remaining * 2 + 'h'}</small>
          </summary>
          <div className="wb-crew-request">
            <strong>{job.title}</strong>
            <span>
              {job.weatherHold
                ? 'Waiting for the weather to clear'
                : job.remaining * 2 + 'h of work left'}
            </span>
          </div>
        </details>
      )}
    </figure>
  );
}

// The crew serves Riverbend. Other districts can dispatch them remotely.
export default memo(function CrewLife({
  town,
  board,
  aspect,
  still,
}: {
  town: Town;
  board: ReturnType<typeof getCrewBoard>;
  aspect: number;
  still: boolean;
}) {
  const terrain = town.districts[0].terrain;
  const cast = board.workers.flatMap((worker) => {
    if (worker.id === 'maya' || !worker.hired) return [];
    const job = board.jobs.find(
      (j) => j.status === 'working' && j.worker === worker.id,
    );
    const site = job ? crewSiteTarget(town, job.site) : homes[worker.id];
    const point = heroSitePoint(terrain, 0, site);
    return [
      spawnCharacter(crewCharacters[worker.id], worker.id, {
        id: worker.id,
        name: worker.name,
        job,
        point,
      }),
    ];
  });
  return cast.map((person) => {
    // Form a group at shared sites, leaving the center of the approach for Maya.
    const neighbors = cast.filter((other) => other.point === person.point);
    const slot = neighbors.indexOf(person);
    const offset =
      neighbors.length === 1 ? 2.8 : (slot - (neighbors.length - 1) / 2) * 4.6;
    return (
      <Neighbor
        key={person.key}
        id={person.id}
        definition={person.definition}
        name={person.name}
        job={person.job}
        target={[
          person.point[0] + offset,
          person.point[1] + 1.25 + slot * 0.45,
        ]}
        terrain={terrain}
        aspect={aspect}
        still={still}
      />
    );
  });
});
