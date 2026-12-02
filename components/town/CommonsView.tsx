'use client';

import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
  COMMONS,
  COMMONS_APPLES,
  type CommonsChoice,
  type CommonsKind,
  type getCommons,
} from '@/lib/town/commons';
import { ResidentPortrait, TownArt } from './TownArt';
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
  home?: boolean;
  commons: ReturnType<typeof getCommons>;
  busy: boolean;
  apples: number;
  prepareLabel?: string;
  onPrepare: () => void;
  onOpen: (kind: CommonsKind) => void;
  onVisit: (choice: CommonsChoice) => void;
}

export function CommonsView({
  location,
  home = false,
  commons,
  busy,
  apples,
  prepareLabel,
  onPrepare,
  onOpen,
  onVisit,
}: CommonsProps) {
  if (commons.stage === 'supper' || commons.stage === 'contribute') {
    const supper = commons.stage === 'supper';
    const missing = Math.max(0, COMMONS_APPLES - apples);
    const action = supper
      ? 'Bring 3 wheat to Bea'
      : missing
        ? 'Visit the orchard'
        : `Share ${COMMONS_APPLES} apples`;
    return (
      <section className="commons-view commons-need">
        <div className="commons-voice">
          {supper ? (
            <ResidentPortrait resident="Bea" />
          ) : (
            <TownArt name="apples" />
          )}
          <div>
            <h3>{supper ? 'Bea’s market supper' : 'Apples for the green'}</h3>
            <p>
              {supper
                ? 'Bea needs 3 wheat to bake for the neighbors. Bring them to her at the market, then join everyone for supper.'
                : `The neighbors in ${location} need ${COMMONS_APPLES} apples to share. ${missing ? `Pick ${missing} more at the orchard.` : 'You have both in your basket.'}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="wb-primary"
          onClick={onPrepare}
          disabled={busy}
        >
          {prepareLabel ?? action}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </section>
    );
  }

  if (commons.stage === 'invited') {
    return (
      <div className="commons-view">
        <section className="commons-place">
          <GreenArt src="/town/life/growers-picnic.webp" />
          <div>
            <h3>{home ? 'Supper is ready' : 'The apple picnic'}</h3>
            <p>
              {home
                ? 'Bea sets the warm loaf on the table. She pulls out a chair for Maya.'
                : 'The neighbors spread a blanket and set down the apple basket. There’s room for Maya and Mochi.'}
            </p>
          </div>
        </section>
        <button
          type="button"
          className="wb-primary"
          onClick={onPrepare}
          disabled={busy}
        >
          {prepareLabel ??
            (home ? 'Join Bea for supper' : 'Join the apple picnic')}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (commons.stage === 'choose') {
    return (
      <div className="commons-view">
        <section
          className="commons-place"
          aria-label={home ? 'Supper on the green' : 'The apple picnic'}
        >
          <GreenArt src="/town/life/growers-picnic.webp" />
          <div>
            <h3>{home ? 'At Bea’s table' : 'On the picnic blanket'}</h3>
            <p>
              {home
                ? '“Pull up a chair, Maya. Nobody’s eaten together here in years. What should we keep on the green?”'
                : 'June passes Maya the apple slices. “When we’ve packed this blanket away, what shall we leave here for everyone?”'}
            </p>
          </div>
        </section>
        <p className="commons-decision">
          Each district can keep one of these places.
        </p>
        <div className="commons-places">
          {projects.map((kind) => {
            const project = COMMONS[kind];
            return (
              <article className="commons-place" key={kind}>
                <GreenArt src={project.art} />
                <div>
                  <h3>{project.name}</h3>
                  <p>{project.description}</p>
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
  const project = COMMONS[place.kind];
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
          <p>
            {scene
              ? scene.memory
              : place.kind === 'kitchen'
                ? '“There’s a loaf to bake and a seat to save. Will you stay for supper?”'
                : '“The lanterns are ready. Who shall we walk home?”'}
          </p>
          {remembered.length === choices.length && (
            <p className="commons-farewell">{project.together}</p>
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
