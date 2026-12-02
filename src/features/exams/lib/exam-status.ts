export type ExamAvailabilityStatus = 'upcoming' | 'open' | 'closed';

export function getExamAvailabilityStatus(
  opensAt: Date,
  closesAt: Date,
  now: Date,
): ExamAvailabilityStatus {
  if (opensAt > now) return 'upcoming';
  if (now < closesAt) return 'open';
  return 'closed';
}
