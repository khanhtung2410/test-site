export function isExamVisibleToStudent(
  examClassIds: readonly string[],
  studentClassIds: readonly string[],
): boolean {
  if (examClassIds.length === 0) return true;
  return examClassIds.some((classId) => studentClassIds.includes(classId));
}
