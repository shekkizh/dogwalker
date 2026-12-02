'use client';

import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
  type CommonsChoice,
  type CommonsKind,
  type getCommons,
} from '@/lib/town/commons';
import { ResidentPortrait } from './TownArt';
import './commons-view.css';

const projects: readonly CommonsKind[] = ['kitchen', 'garden'];
const choices: readonly CommonsChoice[] = [0, 1];

function GreenArt({ src }: { src: string }) {
  return (
    <Image
      className="commons-art"
      src={src}
      width={112}
      height={105}
      unoptimized
      alt=""
      draggable={false}
    />
  );
}

interface CommonsProps {
  location: string;
  commons: ReturnType<typeof getCommons>;
  busy: boolean;
  stock: number;
  prepareLabel?: string;
  onPrepare: () => void;
  onOpen: (kind: CommonsKind) => void;
  onVisit: (choice: CommonsChoice) => void;
}

export function CommonsView({
  location,
  commons,
  busy,
  stock,
  prepareLabel,
  onPrepare,
  onOpen,
  onVisit,
}: CommonsProps) {
  const { chapter } = commons;
  if (commons.stage === 'supper' || commons.stage === 'contribute') {
    const missing = Math.max(0, chapter.amount - stock);
    return (
      <section className="commons-view commons-need">
        <div className="commons-voice">
          <ResidentPortrait resident={chapter.host} />
          <div>
            <h3>{chapter.occasion}</h3>
            <p>{chapter.ask}</p>
            <small>{`${Math.min(stock, chapter.amount)}/${chapter.amount} ${chapter.good} in your basket`}</small>
          </div>
        </div>
        <button
          type="button"
          className="wb-primary"
          onClick={onPrepare}
          disabled={busy}
        >
          {prepareLabel ??
            (missing
              ? `Gather ${missing} ${chapter.good}`
              : chapter.contribute)}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </section>
    );
  }

  if (commons.stage === 'invited') {
    return (
      <div className="commons-view">
        <section className="commons-place">
          <GreenArt src={chapter.art} />
          <div>
            <h3>{chapter.occasion}</h3>
            <p>{chapter.invited}</p>
          </div>
        </section>
        <button
          type="button"
          className="wb-primary"
          onClick={onPrepare}
          disabled={busy}
        >
          {prepareLabel ?? chapter.join}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (commons.stage === 'choose') {
    return (
      <div className="commons-view">
        <section className="commons-place" aria-label={chapter.occasion}>
          <ResidentPortrait resident={chapter.host} />
          <div>
            <h3>{chapter.host}</h3>
            <p>{chapter.decision}</p>
          </div>
        </section>
        <p className="commons-decision">
          Each district can keep one of these places.
        </p>
        <div className="commons-places">
          {projects.map((kind) => {
            const project = chapter.venues[kind];
            return (
              <article className="commons-place" key={kind}>
                <GreenArt src={project.art} />
                <div>
                  <h3>{project.name}</h3>
                  <p>{project.description}</p>
                  {project.gift && (
                    <small className="commons-gift">
                      Meet both neighbors to bring home {project.gift.label}.
                    </small>
                  )}
                  <button
                    type="button"
                    className="wb-primary"
                    disabled={busy}
                    onClick={() => onOpen(kind)}
                  >
                    Open {project.name.toLowerCase()}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  const place = commons.place;
  if (!place) return null;
  const project = chapter.venues[place.kind];
  const remembered = choices.filter((index) => place.memories[index]);
  const scene = place.last !== null ? project.choices[place.last] : null;
  return (
    <div className="commons-view">
      <section
        className="commons-place"
        aria-label={scene ? 'Latest visit' : 'Welcome'}
      >
        <GreenArt src={project.art} />
        <div>
          <h3>{scene ? scene.label : project.host}</h3>
          <p>{scene ? scene.memory : project.welcome}</p>
          {remembered.length === choices.length && (
            <p className="commons-farewell">
              {project.together}
              {project.gift && ` You brought home ${project.gift.label}.`}
            </p>
          )}
        </div>
      </section>
      <section className="commons-visit-section" aria-label="Resident visits">
        <h3>Who will you join?</h3>
        <div className="commons-visits">
          {choices.map((index) => {
            const visit = project.choices[index];
            return (
              <button
                type="button"
                key={index}
                aria-label={visit.label}
                aria-describedby={`commons-${place.kind}-${index}`}
                disabled={busy}
                onClick={() => onVisit(index)}
              >
                <ResidentPortrait resident={visit.resident} />
                <span>
                  <strong>{visit.label}</strong>
                  <small id={`commons-${place.kind}-${index}`}>
                    {visit.detail}
                  </small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
      {remembered.length > 0 && (
        <details className="commons-memories">
          <summary>
            Memories from {location} ({remembered.length})
          </summary>
          <ul>
            {remembered.map((index) => {
              const visit = project.choices[index];
              return (
                <li key={index}>
                  <strong>{visit.label}</strong>
                  <p>{visit.memory}</p>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
