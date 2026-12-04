'use client';

import { useId, useState } from 'react';
import { crewCharacters } from '@/lib/town/characters';
import { SpriteImage } from './SpriteImage';
import {
  ArrowRight,
  Check,
  Clock3,
  CloudRain,
  Landmark,
  NotebookPen,
  Sun,
  UsersRound,
  Wind,
} from 'lucide-react';
import { getCrewBoard, type CrewAction, type WorkerId } from '@/lib/town/crew';
import { type Good, type Town } from '@/lib/town/simulation';
import { TownArt } from './TownArt';
import { CrewCouncil } from './CrewCouncil';
import { workerDescriptions, requestDescriptions } from './crew-descriptions';
import './shift-board.css';

type Board = ReturnType<typeof getCrewBoard>;
type Request = Board['jobs'][number];
type Act = (action: CrewAction) => void;

const dayTimes = ['8 am', '10 am', 'noon', '2 pm', '4 pm', '6 pm'];
const nameFor = (worker: WorkerId) =>
  worker.charAt(0).toUpperCase() + worker.slice(1);

function CrewRoster({
  board,
  busy,
  onAction,
}: {
  board: Board;
  busy: boolean;
  onAction: Act;
}) {
  return (
    <div className="shift-roster">
      <div className="shift-career">
        <TownArt name={board.role === 'Mayor' ? 'maya-mayor' : 'maya'} />
        <div>
          <small>Maya · {board.trust} trust</small>
          <h3>{board.role}</h3>
          <p>{board.nextMilestone}</p>
        </div>
      </div>
      {board.workers.map((person) => {
        const id = person.id;
        if (id === 'maya') return null;
        return (
          <article key={id} className="shift-hire" aria-label={person.name}>
            <span className="shift-sprite" aria-hidden="true">
              <SpriteImage sprite={crewCharacters[id].poses.walk} />
            </span>
            <div className="shift-hire-body">
              <h4>{person.name}</h4>
              <small>
                {person.specialty} · {person.wage} coins per request
              </small>
              <p>{workerDescriptions[person.id]}</p>
              <p className="shift-availability">
                <Clock3 size={13} />
                Today · {person.availability}
              </p>
              {person.hired ? (
                <span className="shift-roster-status">
                  <Check size={14} />
                  {person.assignment ?? 'On the crew'}
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    className="shift-outline"
                    disabled={busy || !!person.hireReason}
                    onClick={() => onAction({ type: 'hireCrew', worker: id })}
                  >
                    Hire {person.name} · {person.hireCost} coins
                  </button>
                  {person.hireReason && (
                    <p className="shift-reason">{person.hireReason}</p>
                  )}
                </>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RequestCard({
  job,
  board,
  busy,
  onAction,
  inventory,
}: {
  job: Request;
  board: Board;
  busy: boolean;
  onAction: Act;
  inventory: Town['inventory'];
}) {
  const [choice, choose] = useState<WorkerId | null>(null);
  const [confirmRecall, setConfirmRecall] = useState(false);
  const titleId = useId();
  const options = job.options;
  const option =
    options.find((item) => item.worker === choice && !item.reason) ??
    options.find((item) => !item.reason) ??
    options[0];
  const open = job.status === 'open',
    working = job.status === 'working';
  const estimated = option ? board.bell + option.duration : 0;
  const time = dayTimes[estimated] ?? 'after closing';
  const required = Object.entries(job.stock) as [Good, number][];
  return (
    <article
      className="shift-request"
      data-status={job.status}
      aria-labelledby={titleId}
    >
      {job.category !== 'neighbor' && (
        <small className="shift-request-type">
          <Landmark size={12} />
          {job.category === 'mandate' ? 'Town mandate' : 'Council request'}
        </small>
      )}
      {job.category === 'council' && board.role === 'Town manager' && open && (
        <p className="shift-council-credit">
          Delegate this request to earn the council’s backing.
        </p>
      )}
      <div className="shift-request-head">
        <h4 id={titleId}>{job.title}</h4>
        <span className="shift-deadline" id={`${titleId}-deadline`}>
          <Clock3 size={13} />
          By {dayTimes[job.due]}
        </span>
      </div>
      {(open || working) && (
        <p className="shift-description">{requestDescriptions[job.kind]}</p>
      )}
      {open && (
        <>
          <div className="shift-terms" id={`${titleId}-terms`}>
            <span>
              <TownArt name="coin" />
              Pays {job.coins} coins
            </span>
            <span>
              {job.outdoor
                ? job.skill === 'routes'
                  ? 'Outdoor route'
                  : 'Outdoor work'
                : 'Indoors'}
            </span>
            {required.map(([good, quantity]) => (
              <span
                key={good}
                className={
                  !job.pantryCovers && inventory[good] < quantity
                    ? 'shift-short'
                    : ''
                }
              >
                <TownArt name={good} />
                {job.pantryCovers ? 'Pantry supplies' : 'Uses'} {quantity}{' '}
                {good === 'apples' && quantity === 1 ? 'apple' : good}
                {!job.pantryCovers && ` · ${inventory[good]} in stock`}
              </span>
            ))}
          </div>
          {option && (
            <div className="shift-dispatch">
              {options.length > 1 && (
                <label>
                  <span className="wb-sr">Choose a worker for {job.title}</span>
                  <select
                    value={option.worker}
                    onChange={(event) => choose(event.target.value as WorkerId)}
                  >
                    {options.map((item) => (
                      <option
                        key={item.worker}
                        value={item.worker}
                        disabled={!!item.reason}
                      >
                        {nameFor(item.worker)} ·{' '}
                        {item.reason ||
                          `${item.duration * 2}h${item.wage ? ` · ${item.wage} coins` : ''}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className="shift-dispatch-button"
                disabled={busy || !!option.reason}
                aria-label={`Send ${nameFor(option.worker)} on ${job.title}`}
                aria-describedby={`${titleId}-deadline ${titleId}-terms ${titleId}-estimate`}
                onClick={() =>
                  onAction({
                    type: 'assignCrew',
                    day: board.day,
                    bell: board.bell,
                    job: job.id,
                    worker: option.worker,
                  })
                }
              >
                Send {nameFor(option.worker)} <ArrowRight size={14} />
              </button>
              <small className="shift-estimate" id={`${titleId}-estimate`}>
                {option.reason ??
                  `Est. finish ${time}${option.wage ? ` · Wage ${option.wage} coins` : ''}`}
                {!option.reason &&
                  option.worker !== 'maya' &&
                  option.wage === 0 &&
                  ' · Council pays wages'}
                {!option.reason &&
                  option.benefitId === 'river' &&
                  ` · ${option.benefit}`}
              </small>
            </div>
          )}
        </>
      )}
      {!open && (
        <div className="shift-job-result">
          {job.worker && <TownArt name={job.worker} />}
          <span>
            {working && job.weatherHold
              ? `${job.worker ? nameFor(job.worker) : 'Crew'} waiting for the weather to clear at 2 pm · ${job.remaining * 2}h left`
              : working
                ? `${job.worker ? nameFor(job.worker) : 'Crew'} on the job · ${job.remaining * 2}h of work left`
                : job.status === 'done'
                  ? `Completed · +${job.coins} coins`
                  : job.status === 'withdrawn'
                    ? 'Withdrawn for today'
                    : job.missedShift
                      ? 'Shift ended before completion'
                      : 'Deadline passed'}
          </span>
        </div>
      )}
      {working &&
        job.worker &&
        (confirmRecall ? (
          <div className="shift-recall">
            <p>
              End this request for today? Any wages and supplies already spent
              stay with the job.
            </p>
            <button
              className="shift-outline"
              type="button"
              disabled={busy}
              onClick={() => setConfirmRecall(false)}
            >
              Keep working
            </button>
            <button
              className="shift-outline"
              type="button"
              disabled={busy}
              onClick={() =>
                onAction({
                  type: 'releaseCrew',
                  day: board.day,
                  bell: board.bell,
                  job: job.id,
                  worker: job.worker!,
                })
              }
            >
              End request
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="shift-call-back"
            disabled={busy}
            onClick={() => setConfirmRecall(true)}
          >
            Call {nameFor(job.worker)} back
          </button>
        ))}
    </article>
  );
}

export function ShiftBoard({
  town,
  busy,
  onAction,
}: {
  town: Town;
  busy: boolean;
  onAction: Act;
}) {
  const board = getCrewBoard(town);
  const [section, setSection] = useState<'requests' | 'crew' | 'council'>(
    'requests',
  );
  const closed = board.bell === board.bells;
  const working = board.jobs.filter((job) => job.status === 'working');
  const active = board.jobs.filter(
    (job) => job.status === 'open' || job.status === 'working',
  );
  const history = board.jobs.filter(
    (job) =>
      job.status === 'done' ||
      job.status === 'missed' ||
      job.status === 'withdrawn',
  );
  const Weather =
    board.weather === 'Downpour'
      ? CloudRain
      : board.weather === 'High winds'
        ? Wind
        : Sun;
  const roster = board.workers.filter((person) => person.hired);
  const recruit = board.workers.find(
    (person) => !person.hired && !person.hireReason,
  );
  const mayaJob = board.workers.find(
    (worker) => worker.id === 'maya',
  )?.assignment;
  const mayor = board.priorities.length > 0;
  const firstPriority =
    mayor && !board.priorities.some((priority) => priority.selected);
  const opening =
    board.day === 1 && board.bell === 0 && !working.length && !history.length;
  const showClockFirst = closed || working.length > 0 || !active.length;
  const clockControl = (
    <div className="shift-clock-control">
      <div>
        <strong>
          {closed
            ? 'Day’s end'
            : working.length
              ? `${working.length} ${working.length === 1 ? 'request' : 'requests'} underway`
              : active.length
                ? 'Crew on standby'
                : 'All caught up'}
        </strong>
        <small>
          {closed
            ? `${history.filter((job) => job.status === 'done').length} of ${board.jobs.length} completed`
            : working.length
              ? 'The crew works together as time passes.'
              : active.length
                ? 'Waiting uses two hours of the shift.'
                : 'No open requests this bell.'}
        </small>
      </div>
      <button
        type="button"
        className="shift-clock"
        disabled={busy || !!board.advanceReason}
        aria-describedby={
          board.advanceReason ? 'shift-advance-reason' : undefined
        }
        onClick={() =>
          onAction({
            type: 'advanceCrew',
            day: board.day,
            bell: board.bell,
          })
        }
      >
        {closed
          ? `Open day ${board.day + 1}`
          : `${working.length ? 'Work' : 'Wait'} until ${dayTimes[board.bell + 1]}`}{' '}
        <ArrowRight size={14} />
      </button>
    </div>
  );
  return (
    <div className="shift-board">
      <header className="shift-watch">
        <div className="shift-watch-top">
          <div>
            <div className="shift-watch-ledger">
              <span className="shift-rank">{board.role}</span>
              <span
                className="shift-wallet"
                aria-label={`${town.coins} coins available`}
              >
                <TownArt name="coin" />
                {town.coins} coins
              </span>
            </div>
            <h3>
              Day {board.day} <span>·</span> {dayTimes[board.bell]}
            </h3>
          </div>
          <span className="shift-skies">
            <Weather size={23} aria-hidden="true" />
            {board.weather}
          </span>
        </div>
        <div className="shift-bells" aria-hidden="true">
          {dayTimes.slice(1).map((time, index) => (
            <i key={time} data-elapsed={index < board.bell} />
          ))}
        </div>
        <p>{board.forecast}</p>
      </header>
      <nav className="shift-sections" aria-label="Noticeboard sections">
        <button
          type="button"
          aria-pressed={section === 'requests'}
          onClick={() => setSection('requests')}
        >
          <NotebookPen size={16} />
          Requests
        </button>
        <button
          type="button"
          aria-pressed={section === 'crew'}
          onClick={() => setSection('crew')}
        >
          <UsersRound size={16} />
          Crew · {roster.length}
          {recruit && (
            <span
              className="shift-available"
              aria-label="Hiring available"
              title="Hiring available"
            />
          )}
        </button>
        {mayor && (
          <button
            type="button"
            aria-pressed={section === 'council'}
            onClick={() => setSection('council')}
          >
            <Landmark size={16} />
            Council
          </button>
        )}
      </nav>
      {section === 'requests' ? (
        <>
          {showClockFirst && clockControl}
          {!opening && board.bulletin && (
            <p className="shift-bulletin">{board.bulletin}</p>
          )}
          {recruit && (
            <button
              className="shift-recruit"
              type="button"
              onClick={() => setSection('crew')}
            >
              <TownArt name={recruit.id} />
              <span>{recruit.name} is available to hire</span>
              <ArrowRight size={15} />
            </button>
          )}
          {board.canTakeOffice && (
            <section className="shift-council">
              <p>{board.nextMilestone}</p>
              {mayaJob && (
                <p>
                  Finish Maya’s work on “{mayaJob}” or call her back to visit
                  the council.
                </p>
              )}
              <button
                type="button"
                className="shift-outline"
                disabled={busy || !!mayaJob}
                onClick={() => onAction({ type: 'takeOffice' })}
              >
                Take office <ArrowRight size={14} />
              </button>
            </section>
          )}
          {mayor && (
            <div className="shift-council-link">
              {board.advanceReason && (
                <p id="shift-advance-reason">{board.advanceReason}</p>
              )}
              <button
                type="button"
                className="shift-recruit"
                onClick={() => setSection('council')}
              >
                <Landmark size={17} />
                {firstPriority ? 'Choose a town priority' : 'Mayor’s desk'}{' '}
                <ArrowRight size={14} />
              </button>
            </div>
          )}
          <div className="shift-requests">
            {active.map((job) => (
              <RequestCard
                key={`${board.day}-${job.id}`}
                job={job}
                board={board}
                busy={busy}
                onAction={onAction}
                inventory={town.inventory}
              />
            ))}
          </div>
          {!showClockFirst && clockControl}
          {history.length > 0 && (
            <details className="shift-archive">
              <summary>Day’s record · {history.length}</summary>
              {history.map((job) => (
                <RequestCard
                  key={job.id}
                  job={job}
                  board={board}
                  busy={busy}
                  onAction={onAction}
                  inventory={town.inventory}
                />
              ))}
            </details>
          )}
        </>
      ) : section === 'council' && mayor ? (
        <CrewCouncil board={board} busy={busy} onAction={onAction} />
      ) : (
        <CrewRoster board={board} busy={busy} onAction={onAction} />
      )}
    </div>
  );
}
