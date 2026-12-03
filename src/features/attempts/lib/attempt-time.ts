export function getAttemptExpiresAt(
  startedAt: Date,
  durationMinutes: number,
  windowClosesAt?: Date,
): Date {
  const expiresAt = new Date(startedAt.getTime() + durationMinutes * 60_000);
  if (windowClosesAt) {
    return expiresAt < windowClosesAt ? expiresAt : windowClosesAt;
  }
  return expiresAt;
}

export function getAttemptWindowWarning({
  startedAt,
  durationMinutes,
  windowClosesAt,
  now,
}: {
  startedAt: Date;
  durationMinutes: number;
  windowClosesAt: Date;
  now: Date;
}) {
  const durationSeconds = durationMinutes * 60;
  const remainingWindowSeconds = Math.max(
    0,
    (windowClosesAt.getTime() - now.getTime()) / 1000,
  );
  const shouldWarn = remainingWindowSeconds < durationSeconds;
  return { shouldWarn, remainingWindowSeconds: Math.floor(remainingWindowSeconds) };
}

export function canReviewAttempt(allowReviewAtStart: boolean, closesAt: Date, now: Date): boolean {
  return allowReviewAtStart && now >= closesAt;
}
