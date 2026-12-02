import { Check, Landmark } from 'lucide-react';
import { type CrewAction, type getCrewBoard } from '@/lib/town/crew';

type Board = ReturnType<typeof getCrewBoard>;

export function CrewCouncil({
  board,
  busy,
  onAction,
}: {
  board: Board;
  busy: boolean;
  onAction: (action: CrewAction) => void;
}) {
  const signed = board.directives.find((directive) => directive.selected);
  const pledged = board.priorities.find((priority) => priority.selected);
  return (
    <section className="shift-council" aria-label="Mayor’s desk">
      <h3>
        <Landmark size={18} />
        Mayor’s desk
      </h3>
      <section className="shift-council-block" aria-label="Town priority">
        <h4>Town priority</h4>
        {!pledged && (
          <p>
            Choose tomorrow’s public work. Finish three of its mandates to earn
            the service.
          </p>
        )}
        {(pledged ? [pledged] : board.priorities).map((priority) => (
          <div key={priority.id} className="shift-policy">
            <strong>
              {priority.name}
              {priority.rank > 0 && (
                <small>
                  {' '}
                  · {priority.rank} completed{' '}
                  {priority.rank === 1 ? 'term' : 'terms'}
                </small>
              )}
            </strong>
            <p id={`priority-${priority.id}-detail`}>{priority.detail}</p>
            <p
              className="shift-policy-benefit"
              id={`priority-${priority.id}-benefit`}
            >
              {priority.benefit}
            </p>
            {priority.selected ? (
              <span className="shift-roster-status">
                <Check size={14} />
                {priority.progress} of 3 mandates completed
              </span>
            ) : (
              <button
                type="button"
                className="shift-outline"
                disabled={busy || !!priority.reason}
                aria-describedby={`priority-${priority.id}-detail priority-${priority.id}-benefit`}
                onClick={() =>
                  onAction({
                    type: 'chooseCrewPriority',
                    day: board.day,
                    priority: priority.id,
                  })
                }
              >
                Choose {priority.name}
              </button>
            )}
            {priority.reason && !pledged && (
              <p className="shift-reason">{priority.reason}</p>
            )}
          </div>
        ))}
      </section>
      <p className="shift-mandate">{board.nextMilestone}</p>
      <section className="shift-council-block" aria-label="Today’s directive">
        <h4>Today’s directive</h4>
        {(signed ? [signed] : board.directives).map((directive) => (
          <div className="shift-policy" key={directive.id}>
            {directive.selected && <strong>{directive.name}</strong>}
            <p id={`directive-${directive.id}-detail`}>{directive.detail}</p>
            {directive.selected ? (
              <span className="shift-roster-status">
                <Check size={14} />
                In effect today
              </span>
            ) : (
              <>
                <button
                  className="shift-outline"
                  type="button"
                  aria-describedby={`directive-${directive.id}-detail`}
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
            )}
          </div>
        ))}
      </section>
    </section>
  );
}
