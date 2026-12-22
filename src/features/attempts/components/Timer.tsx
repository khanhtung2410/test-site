'use client';

import { useEffect, useRef, useState } from 'react';
import {
  clock,
  remainingSeconds,
  remainingSecondsFromOffset,
  timerMilestone,
} from '@/features/attempts/lib/timer';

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
    if (state === 'near') {
      const tick = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
      return () => clearInterval(tick);
    }
    const serverOffsetMs = Date.parse(serverNow) - Date.now();
    const update = () =>
      setRemaining(remainingSecondsFromOffset(expiresAt, Date.now(), serverOffsetMs));
    update();
    const tick = setInterval(update, 1000);
    return () => clearInterval(tick);
  }, [expiresAt, serverNow, state]);

  useEffect(() => {
    // Server co the cap them thoi gian sau khi dong ho da cham 0; cho onExpire
    // duoc bao lai lan sau thay vi de o 00:00:00 cho den fallback 1,5 giay.
    if (remaining > 0) expireFired.current = false;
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
