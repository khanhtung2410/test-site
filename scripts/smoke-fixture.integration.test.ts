import { afterAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({ studentId: '' }));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (role !== 'STUDENT') throw new Error('UNEXPECTED_ROLE_' + role);
    return { id: ctx.studentId, name: 'Hoc vien', username: 'student', role: 'STUDENT' };
  },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  },
}));

import { getStudentAttempt } from '@/features/attempts/queries';
import { closeAttemptFixtureClient, seedAttempt } from '../e2e/helpers/attempt-fixture';
import { deleteSmokeRows, type SmokeManifest } from './smoke-lib';

const connectionString = process.env.DATABASE_URL;
const manifests: SmokeManifest[] = [];

async function seedForSmoke(
  suffix: string,
  options: { classOnly?: boolean; hiddenFromStudents?: boolean },
) {
  const tag = `smoke-it-${Date.now()}-${suffix}`;
  const fixture = await seedAttempt({ questionCount: 1, tag, ...options });
  if (!fixture.attemptId) throw new Error('fixture không có attempt');
  manifests.push({
    smokeTag: tag,
    studentUsername: fixture.studentUsername,
    examId: fixture.examId,
    attemptId: fixture.attemptId,
    classId: fixture.classId ?? undefined,
    questionIds: fixture.questionIds,
  });
  ctx.studentId = fixture.studentUsername;
  return fixture;
}

describe.skipIf(!connectionString)('fixture smoke và trang làm bài (A1)', () => {
  afterAll(async () => {
    for (const manifest of manifests) await deleteSmokeRows(connectionString!, manifest);
    await closeAttemptFixtureClient();
  });

  it('đề smoke gán lớp riêng vẫn mở được trang làm bài của học viên smoke', async () => {
    const fixture = await seedForSmoke('open', { classOnly: true });

    const dto = await getStudentAttempt(fixture.attemptId!);

    expect(dto.attempt.id).toBe(fixture.attemptId);
  });

  it('đề smoke bị ẩn làm trang làm bài trả 404 nên fixture không được dùng hiddenFromStudents', async () => {
    const fixture = await seedForSmoke('hidden', { hiddenFromStudents: true });

    await expect(getStudentAttempt(fixture.attemptId!)).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('classOnly chỉ dùng cho smoke có tag và không đi cùng hiddenFromStudents', async () => {
    await expect(seedAttempt({ classOnly: true })).rejects.toThrow('classOnly');
    await expect(
      seedAttempt({
        tag: `smoke-it-${Date.now()}-both`,
        classOnly: true,
        hiddenFromStudents: true,
      }),
    ).rejects.toThrow('classOnly');
  });
});
