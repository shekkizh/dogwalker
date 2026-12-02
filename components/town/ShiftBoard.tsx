'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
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
              <Image
                unoptimized
                src={`/town/life/crew-${id}.webp`}
                width={400}
                height={100}
                alt=""
              />
            </span>
            <div className="shift-hire-body">
              <h4>{person.name}</h4>
              <small>
                {person.specialty} · {person.wage} coins per request
              </small>
              <p>{person.detail}</p>
              {person.hired ? (
                <span className="shift-roster-status">
                  <Check size={14} />
                  {person.assignment ?? 'Ready for a request'}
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
  const required = Object.entries(job.stock);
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
      <div className="shift-request-head">
        <h4 id={titleId}>{job.title}</h4>
        <span className="shift-deadline">
          <Clock3 size={13} />
          By {dayTimes[job.due]}
        </span>
      </div>
      {(open || working) && <p className="shift-description">{job.detail}</p>}
      {open && (
        <>
          <div className="shift-terms">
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
                  inventory[good as Good] < quantity ? 'shift-short' : ''
                }
              >
                <TownArt name={good} />
                Uses {quantity}{' '}
                {good === 'apples' && quantity === 1 ? 'apple' : good} ·{' '}
                {inventory[good as Good]} in stock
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
              <small className="shift-estimate">
                {option.reason ??
                  `Est. finish ${time}${option.wage ? ` · Wage ${option.wage} coins` : ''}`}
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

function CouncilDesk({
  board,
  busy,
  onAction,
}: {
  board: Board;
  busy: boolean;
  onAction: Act;
}) {
  return (
    <section className="shift-council" aria-label="Mayor’s desk">
      <h3>
        <Landmark size={18} />
        Mayor’s desk
      </h3>
      {board.canTakeOffice && (
        <>
          <p>{board.nextMilestone}</p>
          <button
            className="shift-outline"
            type="button"
            disabled={busy}
            onClick={() => onAction({ type: 'takeOffice' })}
          >
            Take office <ArrowRight size={14} />
          </button>
        </>
      )}
      {board.directives.length > 0 && (
        <p className="shift-mandate">{board.nextMilestone}</p>
      )}
      {board.directives.map((directive) => (
        <div className="shift-directive" key={directive.id}>
          <h4>{directive.name}</h4>
          <p>{directive.detail}</p>
          {directive.selected ? (
            <span className="shift-roster-status">
              <Check size={14} />
              In effect today
            </span>
          ) : (
            !board.directives.some((item) => item.selected) && (
              <>
                <button
                  className="shift-outline"
                  type="button"
                  disabled={busy || !!directive.reason}
                  onClick={() =>
                    onAction({
                      type: 'issueDirective',
                      day: board.day,
                      directive: directive.id,
                    })
                  }
                >
                  {directive.name}
                </button>
                {directive.reason && (
                  <p className="shift-reason">{directive.reason}</p>
                )}
              </>
            )
          )}
        </div>
      ))}
    </section>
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
  const [section, setSection] = useState<'requests' | 'crew'>('requests');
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
  return (
    <div className="shift-board">
      <header className="shift-watch">
        <div className="shift-watch-top">
          <div>
            <span className="shift-rank">{board.role}</span>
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
        <span
          className="shift-wallet"
          aria-label={`${town.coins} coins available`}
        >
          <TownArt name="coin" />
          {town.coins} coins
        </span>
      </nav>
      {section === 'requests' ? (
        <>
          <div className="shift-clock-control">
            <div>
              <strong>
                {closed
                  ? 'Day’s end'
                  : working.length
                    ? `${working.length} ${working.length === 1 ? 'request' : 'requests'} underway`
                    : active.length
                      ? 'Choose a request'
                      : 'All caught up'}
              </strong>
              <small>
                {closed
                  ? `${history.filter((job) => job.status === 'done').length} of ${board.jobs.length} completed`
                  : working.length
                    ? 'The crew works together as time passes.'
                    : active.length
                      ? 'Send someone out, then move the clock.'
                      : 'No open requests this bell.'}
              </small>
            </div>
            <button
              type="button"
              className="shift-clock"
              disabled={busy}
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
                : `Work until ${dayTimes[board.bell + 1]}`}{' '}
              <ArrowRight size={14} />
            </button>
          </div>
          {board.bulletin && <p className="shift-bulletin">{board.bulletin}</p>}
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
          {(board.canTakeOffice || board.directives.length > 0) && (
            <CouncilDesk board={board} busy={busy} onAction={onAction} />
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
      ) : (
        <CrewRoster board={board} busy={busy} onAction={onAction} />
      )}
    </div>
  );
}
