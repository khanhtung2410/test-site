'use client';

import { useEffect, useState } from 'react';
import { clock, remainingSeconds, timerMilestone } from '@/features/attempts/lib/timer';

export function Timer({
  expiresAt,
  serverNow,
  state,
}: {
  expiresAt: string;
  serverNow: string;
  state?: string;
}) {
  const [remaining, setRemaining] = useState(() => remainingSeconds(expiresAt, serverNow, state));

  useEffect(() => {
    const tick = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(tick);
  }, []);

  const milestone = timerMilestone(remaining);
  return (
    <>
      <span
        role="timer"
        aria-label="Thời gian còn lại"
        aria-live="off"
        className="font-mono text-sm font-semibold tabular-nums"
      >
        {clock(remaining)}
      </span>
      <span className="sr-only" role="status">
        {milestone}
      </span>
    </>
  );
}
