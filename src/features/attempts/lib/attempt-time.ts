export function getAttemptExpiresAt(startedAt: Date, durationMinutes: number): Date {
  return new Date(startedAt.getTime() + durationMinutes * 60_000);
}

export function canReviewAttempt(allowReviewAtStart: boolean, closesAt: Date, now: Date): boolean {
  return allowReviewAtStart && now >= closesAt;
}
