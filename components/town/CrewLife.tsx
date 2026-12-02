'use client';

import Image from 'next/image';
import { memo, useLayoutEffect, useRef } from 'react';
import type { getCrewBoard } from '@/lib/town/crew';
import { crewSiteTarget } from '@/lib/town/hero-jobs';
import { planHeroRoute, sampleHeroRoute } from '@/lib/town/hero-route';
import { heroFootpaths, heroSitePoint } from '@/lib/town/hero-spots';
import type { Point } from '@/lib/town/paths';
import type { Town } from '@/lib/town/simulation';
import './crew-life.css';

const homes = { june: 'gathering', theo: 'station', bea: 'market' } as const;
type NeighborId = keyof typeof homes;

function Neighbor({
  id,
  name,
  task,
  target,
  terrain,
  aspect,
  still,
}: {
  id: NeighborId;
  name: string;
  task?: string;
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
      el.style.zIndex = String(Math.round(point[1]) + 2);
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
      aria-label={name + (task ? ' · ' + task : ' · on call')}
      data-worker={id}
    >
      <div className="wb-crew-figure">
        <div className="wb-crew-film">
          <Image
            unoptimized
            src={'/town/life/crew-' + id + '.webp'}
            alt=""
            width={400}
            height={100}
            draggable={false}
          />
        </div>
        {task && <span className="wb-crew-name">{name}</span>}
      </div>
    </figure>
  );
}

// The crew serves Riverbend. Other districts can dispatch them remotely.
export const CrewLife = memo(function CrewLife({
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
    return [{ id: worker.id, name: worker.name, task: job?.title, point }];
  });
  return cast.map((person) => {
    // Form a group at shared sites, leaving the center of the approach for Maya.
    const neighbors = cast.filter((other) => other.point === person.point);
    const slot = neighbors.indexOf(person);
    const offset =
      neighbors.length === 1 ? 1.9 : (slot - (neighbors.length - 1) / 2) * 3.7;
    return (
      <Neighbor
        key={person.id}
        id={person.id}
        name={person.name}
        task={person.task}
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
