'use client';

import { useEffect, useRef, useState } from 'react';
import { clock, remainingSeconds, timerMilestone } from '@/features/attempts/lib/timer';

export function Timer({
  expiresAt,
  serverNow,
  state,
  onNear,
  onExpire,
}: {
  expiresAt: string;
  serverNow: string;
  state?: string;
  onNear?: () => void;
  onExpire?: () => void;
}) {
  const [remaining, setRemaining] = useState(() => remainingSeconds(expiresAt, serverNow, state));
  const nearFired = useRef(false);
  const expireFired = useRef(false);

  useEffect(() => {
    const tick = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (remaining <= 300 && remaining > 0 && !nearFired.current && onNear) {
      nearFired.current = true;
      onNear();
    }
    if (remaining === 0 && !expireFired.current && onExpire) {
      expireFired.current = true;
      onExpire();
    }
  }, [remaining, onNear, onExpire]);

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
