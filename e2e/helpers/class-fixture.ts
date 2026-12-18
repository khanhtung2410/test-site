import { hashSync } from 'bcryptjs';
import { Client } from 'pg';

const DEMO_PASSWORD = 'Demo@12345';

let clientPromise: Promise<Client> | undefined;

function getClient(): Promise<Client> {
  if (!clientPromise) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL chua duoc dat cho E2E');
    const client = new Client({ connectionString });
    clientPromise = client.connect().then(() => client);
  }
  return clientPromise;
}

export async function closeClassFixtureClient(): Promise<void> {
  const pending = clientPromise;
  if (!pending) return;
  clientPromise = undefined;
  const client = await pending;
  await client.end();
}

export type ClassFixture = {
  teacherId: string;
  teacherUsername: string;
  teacherName: string;
  studentInUsername: string;
  studentOutUsername: string;
  className: string;
  examId: string;
  classedExamTitle: string;
  questionText: string;
  cleanup: () => Promise<void>;
};

function tag(): string {
  return `e2e_cls_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function seedClassFixture(): Promise<ClassFixture> {
  const client = await getClient();
  const id = tag();
  const short = id
    .slice(-8)
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  const teacherId = `${id}_teacher`;
  const studentInId = `${id}_student_in`;
  const studentOutId = `${id}_student_out`;
  const questionId = `${id}_question`;
  const classId = `${id}_class`;
  const examId = `${id}_exam`;
  const teacherUsername = `t_${short}`;
  const teacherName = `Giao vien lop E2E ${short}`;
  const studentInUsername = `si_${short}`;
  const studentOutUsername = `so_${short}`;
  const className = `Lop E2E ${id}`;
  const classedExamTitle = `De lop E2E ${id}`;
  const questionText = `Cau hoi lop E2E ${id}`;
  const timestamp = new Date().toISOString();
  const opensAt = new Date(Date.now() - 60_000).toISOString();
  const closesAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const passwordHash = hashSync(DEMO_PASSWORD, 4);

  await client.query(
    'INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7), ($8,$9,$10,$4,$11,$6,$7), ($12,$13,$14,$4,$11,$6,$7)',
    [
      teacherId,
      teacherUsername,
      teacherName,
      passwordHash,
      'TEACHER',
      timestamp,
      timestamp,
      studentInId,
      studentInUsername,
      'Hoc vien trong lop',
      'STUDENT',
      studentOutId,
      studentOutUsername,
      'Hoc vien ngoai lop',
    ],
  );

  await client.query(
    'INSERT INTO "Question" (id, "authorId", text, type, points, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [questionId, teacherId, questionText, 'SINGLE', 5, timestamp, timestamp],
  );
  await client.query(
    'INSERT INTO "QuestionOption" (id, "questionId", text, "isCorrect", "sortOrder") VALUES ($1,$2,$3,$4,$5), ($6,$2,$7,$8,$9)',
    [
      `${id}_option_a`,
      questionId,
      'Dap an dung',
      true,
      0,
      `${id}_option_b`,
      'Dap an sai',
      false,
      1,
    ],
  );

  await client.query(
    'INSERT INTO "Class" (id, "ownerId", name, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5)',
    [classId, teacherId, `Lop chan xoa ${id}`, timestamp, timestamp],
  );
  await client.query(
    'INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "allowReview", "hiddenFromStudents", "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [
      examId,
      teacherId,
      classedExamTitle,
      30,
      2,
      opensAt,
      closesAt,
      false,
      false,
      timestamp,
      timestamp,
    ],
  );
  await client.query(
    'INSERT INTO "ExamQuestion" ("examId", "questionId", "sortOrder") VALUES ($1,$2,$3)',
    [examId, questionId, 0],
  );
  await client.query('INSERT INTO "ExamClass" ("examId", "classId") VALUES ($1,$2)', [
    examId,
    classId,
  ]);

  return {
    teacherId,
    teacherUsername,
    teacherName,
    studentInUsername,
    studentOutUsername,
    className,
    examId,
    classedExamTitle,
    questionText,
    cleanup: async () => {
      const examIds = 'SELECT id FROM "Exam" WHERE "authorId" = $1';
      const classIds = 'SELECT id FROM "Class" WHERE "ownerId" = $1';
      await client.query(
        `DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (${examIds}))`,
        [teacherId],
      );
      await client.query(
        `DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (${examIds}))`,
        [teacherId],
      );
      await client.query(`DELETE FROM "Attempt" WHERE "examId" IN (${examIds})`, [teacherId]);
      await client.query(
        `DELETE FROM "ExamClass" WHERE "examId" IN (${examIds}) OR "classId" IN (${classIds})`,
        [teacherId],
      );
      await client.query(`DELETE FROM "ExamQuestion" WHERE "examId" IN (${examIds})`, [teacherId]);
      await client.query(`DELETE FROM "Exam" WHERE "authorId" = $1`, [teacherId]);
      await client.query(
        'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE "authorId" = $1)',
        [teacherId],
      );
      await client.query('DELETE FROM "Question" WHERE "authorId" = $1', [teacherId]);
      await client.query(`DELETE FROM "ClassMember" WHERE "classId" IN (${classIds})`, [teacherId]);
      await client.query('DELETE FROM "Class" WHERE "ownerId" = $1', [teacherId]);
      await client.query('DELETE FROM "User" WHERE id = ANY($1)', [
        [teacherId, studentInId, studentOutId],
      ]);
    },
  };
}
