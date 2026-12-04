import { useEffect, useState } from 'react';

import { VISIT_KEY, wasReset } from './save-keys';
const hour = 60 * 60 * 1000;

interface Visit {
  generation: number;
  at: number;
}

export function useReturnVisit(ready: boolean, generation: number) {
  const [arrival, setArrival] = useState<{
    generation: number;
    away: number;
  } | null>(null);

  useEffect(() => {
    if (!ready) return;
    function remember() {
      try {
        if (wasReset(localStorage, generation)) return;
        const visit: Visit = { generation, at: Date.now() };
        localStorage.setItem(VISIT_KEY, JSON.stringify(visit));
      } catch {
        // The atlas still shows current harvests when storage is unavailable.
      }
    }
    function arrive() {
      if (document.hidden) return;
      try {
        const previous: Visit | null = JSON.parse(
          localStorage.getItem(VISIT_KEY) ?? 'null',
        );
        if (
          previous?.generation === generation &&
          Number.isFinite(previous.at)
        ) {
          const away = Date.now() - previous.at;
          if (away >= 4 * hour) setArrival({ generation, away });
        }
      } catch {
        // A missing visit marker is a first visit.
      }
      remember();
    }
    function visibility() {
      if (document.hidden) remember();
      else arrive();
    }
    arrive();
    const timer = window.setInterval(
      () => {
        if (!document.hidden) remember();
      },
      3 * 60 * 1000,
    );
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', remember);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', remember);
    };
  }, [generation, ready]);

  return arrival?.generation === generation ? arrival.away : 0;
}
