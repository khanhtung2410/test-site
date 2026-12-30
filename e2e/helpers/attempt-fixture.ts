import { hashSync } from 'bcryptjs';
import { Client } from 'pg';
import { deferFixtureCleanup } from './fixture-cleanup';

const DEMO_PASSWORD = 'Demo@12345';

let clientPromise: Promise<Client> | undefined;

function getClient(): Promise<Client> {
  if (!clientPromise) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL chưa được đặt cho E2E');
    const client = new Client({ connectionString });
    clientPromise = client.connect().then(() => client);
  }
  return clientPromise;
}

export async function closeAttemptFixtureClient(): Promise<void> {
  const pending = clientPromise;
  if (!pending) return;
  clientPromise = undefined;
  const client = await pending;
  await client.end();
}

type SeedOptions = {
  questionCount?: number;
  answeredCount?: number;
  answerOptionIndexes?: number[];
  expiresInSeconds?: number;
  durationMinutes?: number;
  allowReview?: boolean;
  status?: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';
  submittedAt?: Date;
  startedAt?: Date;
  opensAt?: Date;
  expiresAt?: Date;
  closesAt?: Date;
  score?: number;
  title?: string;
  withAttempt?: boolean;
  hiddenFromStudents?: boolean;
  /**
   * Chỉ cho smoke (cần `tag`): gán đề cho một lớp chỉ có học viên smoke, để người dùng
   * thật không thấy đề. Không dùng `hiddenFromStudents` vì đề bị ẩn làm trang
   * `/attempts/<id>` trả 404 (A1).
   */
  classOnly?: boolean;
  tag?: string;
  password?: string;
  hashRounds?: number;
};

export type AttemptFixture = {
  studentUsername: string;
  teacherUsername: string;
  examId: string;
  examTitle: string;
  attemptId: string | null;
  classId: string | null;
  questionIds: string[];
  optionIdsByQuestion: string[][];
  attemptOptionIdsByQuestion: string[][];
  correctAttemptOptionIds: string[];
  attemptQuestionIds: string[];
  cleanup: () => Promise<void>;
};

/**
 * Đọc đáp án đã lưu thật trong PostgreSQL theo câu gốc, dùng cho bằng chứng K4.
 * Trả về danh sách id của AttemptOption đã lưu, hoặc null khi chưa có bản ghi.
 */
export async function readSavedOptions(
  attemptId: string,
  attemptQuestionId: string,
): Promise<string[] | null> {
  const client = await getClient();
  const result = await client.query<{ selectedOptionIds: string[] }>(
    'SELECT "selectedOptionIds" FROM "AttemptAnswer" WHERE "attemptId" = $1 AND "attemptQuestionId" = $2',
    [attemptId, attemptQuestionId],
  );
  return result.rows[0]?.selectedOptionIds ?? null;
}

export type AttemptRow = {
  status: string;
  score: number | null;
  submittedAt: string | null;
  attemptCount: number;
  answerCount: number;
};

/**
 * Đọc trạng thái cuối của lượt làm và đếm số dòng điểm/đáp án.
 * Dùng cho K3: hai tab nộp đồng thời không được tạo thêm dòng `Attempt`.
 */
export async function readAttemptRow(attemptId: string): Promise<AttemptRow | null> {
  const client = await getClient();
  const result = await client.query<{
    status: string;
    score: number | null;
    submittedAt: Date | null;
    attemptCount: number;
    answerCount: number;
  }>(
    `SELECT a.status,
            a.score,
            a."submittedAt",
            (SELECT COUNT(*)::int FROM "Attempt" counted WHERE counted."examId" = a."examId") AS "attemptCount",
            (SELECT COUNT(*)::int FROM "AttemptAnswer" answer WHERE answer."attemptId" = a.id) AS "answerCount"
       FROM "Attempt" a
      WHERE a.id = $1`,
    [attemptId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    status: row.status,
    score: row.score,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    attemptCount: row.attemptCount,
    answerCount: row.answerCount,
  };
}

/**
 * Đẩy `expiresAt` về quá khứ để kiểm tra surface hết hạn mà không phải chờ thật.
 * Server vẫn là nơi quyết định hết hạn: trang kết quả gọi `finalizeAttempt` khi
 * `expiresAt <= now`, nên test chỉ rút ngắn thời gian chứ không tự đổi trạng thái.
 */
export async function hideExam(examId: string): Promise<void> {
  const client = await getClient();
  await client.query('UPDATE "Exam" SET "hiddenFromStudents" = true WHERE id = $1', [examId]);
}

export async function expireAttempt(attemptId: string): Promise<void> {
  const client = await getClient();
  // Cột là `timestamp without time zone` và fixture ghi bằng UTC (`toISOString()`),
  // nên phải đổi `NOW()` về UTC; nếu không, session timezone +07 đẩy giá trị đi 7 giờ
  // và vi phạm `attempt_window_close_chk`.
  await client.query(
    'UPDATE "Attempt" SET "expiresAt" = GREATEST("startedAt" + INTERVAL \'1 second\', (NOW() AT TIME ZONE \'UTC\') - INTERVAL \'1 second\') WHERE id = $1',
    [attemptId],
  );
}

function tag(): string {
  return `e2e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function optionText(questionIndex: number, optionIndex: number): string {
  return `Đáp án ${questionIndex + 1}-${String.fromCharCode(65 + optionIndex)}`;
}

export async function seedAttempt(options: SeedOptions = {}): Promise<AttemptFixture> {
  const client = await getClient();
  const rawTag = options.tag ?? tag();
  if (options.tag !== undefined) {
    if (!rawTag.startsWith('smoke-') || rawTag.length < 16) {
      throw new Error('options.tag phải bắt đầu bằng smoke- và đủ dài (>=16).');
    }
    if (/[%_\\\s]/.test(rawTag)) {
      throw new Error('options.tag không được chứa ký tự %, _, \\ hoặc khoảng trắng.');
    }
  }
  const id = rawTag;
  const tagPrefix = id + '-';
  const questionCount = options.questionCount ?? 2;
  const answeredCount = Math.min(options.answeredCount ?? 0, questionCount);
  const status = options.status ?? 'IN_PROGRESS';
  const now = new Date();
  const startedAt = options.startedAt ?? new Date(now.getTime() - 60_000);
  const expiresAt =
    options.expiresAt ?? new Date(now.getTime() + (options.expiresInSeconds ?? 1800) * 1000);
  const durationMinutes = options.durationMinutes ?? 30;
  const points = 5;
  const closesAt = options.closesAt ?? new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const timestamp = now.toISOString();

  const teacherId = options.tag ? `${tagPrefix}teacher` : `e2e_teacher_${id}`;
  const studentId = options.tag ? `${tagPrefix}student` : `e2e_student_${id}`;
  const studentUsername = options.tag ? `${tagPrefix}student` : `student_${id}`;
  const teacherUsername = options.tag ? `${tagPrefix}teacher` : `teacher_${id}`;
  const examId = options.tag ? `${tagPrefix}exam` : `e2e_exam_${id}`;
  const examTitle = options.title ?? (options.tag ? `Đề smoke ${id}` : `Đề E2E ${id}`);
  const attemptId =
    options.withAttempt === false
      ? null
      : options.tag
        ? `${tagPrefix}attempt`
        : `e2e_attempt_${id}`;
  if (options.classOnly && !options.tag) {
    throw new Error('classOnly chỉ dùng cho smoke có tag, vì cleanup theo manifest hoặc prefix.');
  }
  if (options.classOnly && options.hiddenFromStudents) {
    throw new Error(
      'classOnly và hiddenFromStudents không dùng chung: đề ẩn làm trang làm bài trả 404.',
    );
  }
  const classId = options.classOnly ? `${tagPrefix}class` : null;
  const questionIds: string[] = [];
  const optionIdsByQuestion: string[][] = [];
  const attemptQuestionIds: string[] = [];
  const attemptOptionIdsByQuestion: string[][] = [];

  const passwordHash = hashSync(options.password ?? DEMO_PASSWORD, options.hashRounds ?? 4);
  await client.query(
    'INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7), ($8,$9,$10,$11,$12,$6,$7)',
    [
      teacherId,
      teacherUsername,
      'Giáo viên E2E',
      passwordHash,
      'TEACHER',
      timestamp,
      timestamp,
      studentId,
      studentUsername,
      'Học viên E2E',
      passwordHash,
      'STUDENT',
    ],
  );

  const questions = Array.from({ length: questionCount }, (_, questionIndex) => {
    const questionId = options.tag
      ? `${tagPrefix}q_${questionIndex}`
      : `e2e_q_${id}_${questionIndex}`;
    questionIds.push(questionId);
    const optionIds = [0, 1].map((optionIndex) =>
      options.tag
        ? `${tagPrefix}o_${questionIndex}_${optionIndex}`
        : `e2e_o_${id}_${questionIndex}_${optionIndex}`,
    );
    optionIdsByQuestion.push(optionIds);
    return {
      questionId,
      optionIds,
      text: `Câu hỏi E2E ${questionIndex + 1}`,
    };
  });

  await client.query(
    'INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "allowReview", "hiddenFromStudents", "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [
      examId,
      teacherId,
      examTitle,
      durationMinutes,
      2,
      (options.opensAt ?? new Date(now.getTime() - 60 * 60 * 1000)).toISOString(),
      closesAt.toISOString(),
      options.allowReview ?? false,
      options.hiddenFromStudents ?? false,
      timestamp,
      timestamp,
    ],
  );

  if (classId) {
    await client.query(
      'INSERT INTO "Class" (id, "ownerId", name, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$4)',
      [classId, teacherId, `Lớp smoke ${id}`, timestamp],
    );
    await client.query('INSERT INTO "ClassMember" ("classId", "studentId") VALUES ($1,$2)', [
      classId,
      studentId,
    ]);
    await client.query('INSERT INTO "ExamClass" ("examId", "classId") VALUES ($1,$2)', [
      examId,
      classId,
    ]);
  }

  for (const [questionIndex, question] of questions.entries()) {
    await client.query(
      'INSERT INTO "Question" (id, "authorId", text, type, points, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [question.questionId, teacherId, question.text, 'SINGLE', points, timestamp, timestamp],
    );
    for (const [optionIndex, optionId] of question.optionIds.entries()) {
      await client.query(
        'INSERT INTO "QuestionOption" (id, "questionId", text, "isCorrect", "sortOrder") VALUES ($1,$2,$3,$4,$5)',
        [
          optionId,
          question.questionId,
          optionText(questionIndex, optionIndex),
          optionIndex === 0,
          optionIndex,
        ],
      );
    }
    await client.query(
      'INSERT INTO "ExamQuestion" ("examId", "questionId", "sortOrder") VALUES ($1,$2,$3)',
      [examId, question.questionId, questionIndex],
    );
  }

  if (attemptId) {
    const submittedAt =
      status === 'IN_PROGRESS'
        ? null
        : (options.submittedAt ?? new Date(expiresAt.getTime() - 60_000)).toISOString();
    const score =
      status === 'IN_PROGRESS'
        ? null
        : (options.score ?? Math.min(answeredCount, questionCount) * points);
    const maxScore = questionCount * points;

    await client.query(
      'INSERT INTO "Attempt" (id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt", score, "maxScore", "allowReview", "durationSeconds", "extraSeconds", "windowClosesAt", "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)',
      [
        attemptId,
        examId,
        studentId,
        1,
        status,
        `seed-${id}`,
        startedAt.toISOString(),
        expiresAt.toISOString(),
        submittedAt,
        score,
        maxScore,
        options.allowReview ?? false,
        durationMinutes * 60,
        0,
        closesAt.toISOString(),
        timestamp,
        timestamp,
      ],
    );

    for (const [questionIndex, question] of questions.entries()) {
      const attemptQuestionId = options.tag
        ? `${tagPrefix}aq_${questionIndex}`
        : `e2e_aq_${id}_${questionIndex}`;
      attemptQuestionIds.push(attemptQuestionId);
      const attemptOptionIds = question.optionIds.map((_optionId, optionIndex) =>
        options.tag
          ? `${tagPrefix}ao_${questionIndex}_${optionIndex}`
          : `e2e_ao_${id}_${questionIndex}_${optionIndex}`,
      );
      attemptOptionIdsByQuestion.push(attemptOptionIds);
      const answered = questionIndex < answeredCount;
      const answerOptionIndex = options.answerOptionIndexes?.[questionIndex] ?? 0;
      const selectedCorrect = answered && answerOptionIndex === 0;
      await client.query(
        'INSERT INTO "AttemptQuestion" (id, "attemptId", "sourceQuestionId", text, type, points, "sortOrder", "awardedPoints", "isCorrect") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [
          attemptQuestionId,
          attemptId,
          question.questionId,
          question.text,
          'SINGLE',
          points,
          questionIndex,
          status === 'IN_PROGRESS' ? null : selectedCorrect ? points : 0,
          status === 'IN_PROGRESS' ? null : selectedCorrect,
        ],
      );
      for (const [optionIndex, optionId] of question.optionIds.entries()) {
        await client.query(
          'INSERT INTO "AttemptOption" (id, "attemptQuestionId", "sourceOptionId", text, "isCorrect", "sortOrder") VALUES ($1,$2,$3,$4,$5,$6)',
          [
            attemptOptionIds[optionIndex],
            attemptQuestionId,
            optionId,
            optionText(questionIndex, optionIndex),
            optionIndex === 0,
            optionIndex,
          ],
        );
      }
      if (answered) {
        await client.query(
          'INSERT INTO "AttemptAnswer" (id, "attemptId", "attemptQuestionId", "selectedOptionIds", "savedAt", "clientSeq") VALUES ($1,$2,$3,$4,$5,$6)',
          [
            options.tag ? `${tagPrefix}ans_${questionIndex}` : `e2e_ans_${id}_${questionIndex}`,
            attemptId,
            attemptQuestionId,
            [attemptOptionIds[answerOptionIndex] ?? attemptOptionIds[0]!],
            timestamp,
            questionIndex + 1,
          ],
        );
      }
    }
  }

  return {
    studentUsername,
    teacherUsername,
    examId,
    examTitle,
    attemptId,
    classId,
    questionIds,
    optionIdsByQuestion,
    attemptOptionIdsByQuestion,
    correctAttemptOptionIds: attemptOptionIdsByQuestion.map((ids) => ids[0]),
    attemptQuestionIds,
    cleanup: async () => {
      deferFixtureCleanup({
        kind: 'attempt',
        examId,
        questionIds,
        userIds: [teacherId, studentId],
      });
    },
  };
}
