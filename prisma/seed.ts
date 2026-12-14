import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client';
import { assertSafeSeedDatabase } from './seed-safety';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Seed không chạy trên production');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
assertSafeSeedDatabase(connectionString);

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const demoPassword = 'Demo@12345';
const demoStartedAt = new Date('2026-03-02T01:00:00.000Z');
const demoExpiresAt = new Date('2026-03-02T01:30:00.000Z');
const demoSubmittedAt = new Date('2026-03-02T01:20:00.000Z');

type SeedOption = { id: string; text: string; correct: boolean };
type SeedQuestion = {
  id: string;
  text: string;
  type: 'SINGLE' | 'MULTI';
  points: number;
  tagId: string;
  authorId?: string;
  options: SeedOption[];
};
type SeedExam = {
  id: string;
  title: string;
  durationMinutes: number;
  maxAttempts: number;
  allowReview: boolean;
  opensAt: Date;
  closesAt: Date;
  authorId?: string;
  questionIds: string[];
};
type SeedAttempt = {
  id: string;
  examId: string;
  studentId: string;
  attemptNumber: number;
  status: 'SUBMITTED' | 'EXPIRED';
  startedAt: Date;
  expiresAt: Date;
  submittedAt: Date | null;
  allowReview: boolean;
  durationSeconds: number;
  windowClosesAt: Date;
  questions: { questionId: string; chosen: string[] }[];
};

const tags = [
  { id: 'seed_tag_sql', name: 'SQL' },
  { id: 'seed_tag_http', name: 'HTTP' },
  { id: 'seed_tag_js', name: 'JavaScript' },
] as const;

const questions: SeedQuestion[] = [
  {
    id: 'seed_question_single',
    text: 'Câu nào là khóa chính trong bảng?',
    type: 'SINGLE',
    points: 2,
    tagId: 'seed_tag_sql',
    options: [
      { id: 'seed_option_single_a', text: 'Khóa chính định danh duy nhất mỗi hàng', correct: true },
      { id: 'seed_option_single_b', text: 'Khóa chính cho phép trùng giá trị', correct: false },
    ],
  },
  {
    id: 'seed_question_multi',
    text: 'Phương thức HTTP nào thường dùng để đọc dữ liệu?',
    type: 'MULTI',
    points: 3,
    tagId: 'seed_tag_http',
    options: [
      { id: 'seed_option_multi_a', text: 'GET', correct: true },
      { id: 'seed_option_multi_b', text: 'HEAD', correct: true },
      { id: 'seed_option_multi_c', text: 'DELETE', correct: false },
    ],
  },
  {
    id: 'seed_question_sql_index',
    text: 'Chỉ mục (index) trong cơ sở dữ liệu dùng để làm gì?',
    type: 'SINGLE',
    points: 2,
    tagId: 'seed_tag_sql',
    options: [
      { id: 'seed_option_index_a', text: 'Tăng tốc truy vấn đọc', correct: true },
      { id: 'seed_option_index_b', text: 'Bảo đảm mọi cột đều duy nhất', correct: false },
      { id: 'seed_option_index_c', text: 'Tự động sao lưu dữ liệu', correct: false },
    ],
  },
  {
    id: 'seed_question_http_status',
    text: 'Mã trạng thái HTTP nào biểu thị "Không tìm thấy"?',
    type: 'SINGLE',
    points: 1,
    tagId: 'seed_tag_http',
    options: [
      { id: 'seed_option_status_a', text: '200', correct: false },
      { id: 'seed_option_status_b', text: '404', correct: true },
      { id: 'seed_option_status_c', text: '500', correct: false },
    ],
  },
  {
    id: 'seed_question_js_array',
    text: 'Phương thức nào thêm phần tử vào cuối mảng trong JavaScript?',
    type: 'SINGLE',
    points: 1,
    tagId: 'seed_tag_js',
    options: [
      { id: 'seed_option_array_a', text: 'push()', correct: true },
      { id: 'seed_option_array_b', text: 'pop()', correct: false },
      { id: 'seed_option_array_c', text: 'shift()', correct: false },
    ],
  },
  {
    id: 'seed_question_multi_sql',
    text: 'Lệnh SQL nào thuộc nhóm DML?',
    type: 'MULTI',
    points: 2,
    tagId: 'seed_tag_sql',
    options: [
      { id: 'seed_option_dml_a', text: 'INSERT', correct: true },
      { id: 'seed_option_dml_b', text: 'UPDATE', correct: true },
      { id: 'seed_option_dml_c', text: 'SELECT', correct: false },
      { id: 'seed_option_dml_d', text: 'CREATE', correct: false },
    ],
  },
  // Ngân hàng riêng của teacher2 để kiểm tra quy tắc chỉ thấy câu của mình.
  {
    id: 'seed_question_t2_http',
    text: 'Mã trạng thái HTTP nào biểu thị "Đã tạo thành công"?',
    type: 'SINGLE',
    points: 1,
    tagId: 'seed_tag_http',
    authorId: 'seed_user_teacher2',
    options: [
      { id: 'seed_option_t2_http_a', text: '201', correct: true },
      { id: 'seed_option_t2_http_b', text: '204', correct: false },
      { id: 'seed_option_t2_http_c', text: '301', correct: false },
    ],
  },
  {
    id: 'seed_question_t2_sql',
    text: 'Từ khóa nào dùng để sắp xếp kết quả truy vấn?',
    type: 'SINGLE',
    points: 2,
    tagId: 'seed_tag_sql',
    authorId: 'seed_user_teacher2',
    options: [
      { id: 'seed_option_t2_sql_a', text: 'ORDER BY', correct: true },
      { id: 'seed_option_t2_sql_b', text: 'GROUP BY', correct: false },
      { id: 'seed_option_t2_sql_c', text: 'WHERE', correct: false },
    ],
  },
  // Ngân hàng riêng của teacher3.
  {
    id: 'seed_question_t3_js',
    text: 'Kiểu dữ liệu nào trong JavaScript là kiểu nguyên thủy?',
    type: 'SINGLE',
    points: 1,
    tagId: 'seed_tag_js',
    authorId: 'seed_user_teacher3',
    options: [
      { id: 'seed_option_t3_js_a', text: 'number', correct: true },
      { id: 'seed_option_t3_js_b', text: 'array', correct: false },
      { id: 'seed_option_t3_js_c', text: 'object', correct: false },
    ],
  },
  {
    id: 'seed_question_t3_http',
    text: 'Phương thức HTTP nào thường dùng để cập nhật toàn bộ tài nguyên?',
    type: 'MULTI',
    points: 2,
    tagId: 'seed_tag_http',
    authorId: 'seed_user_teacher3',
    options: [
      { id: 'seed_option_t3_http_a', text: 'PUT', correct: true },
      { id: 'seed_option_t3_http_b', text: 'PATCH', correct: true },
      { id: 'seed_option_t3_http_c', text: 'GET', correct: false },
    ],
  },
];

const exams: SeedExam[] = [
  {
    id: 'seed_exam_mock',
    title: 'Đề minh họa cơ sở dữ liệu',
    durationMinutes: 30,
    maxAttempts: 2,
    allowReview: false,
    opensAt: new Date('2026-01-05T01:00:00.000Z'),
    closesAt: new Date('2026-12-31T16:59:59.000Z'),
    questionIds: ['seed_question_single', 'seed_question_multi'],
  },
  {
    id: 'seed_exam_review',
    title: 'Đề ôn tập có xem đáp án',
    durationMinutes: 20,
    maxAttempts: 1,
    allowReview: true,
    opensAt: new Date('2026-01-01T01:00:00.000Z'),
    closesAt: new Date('2026-06-30T16:59:59.000Z'),
    questionIds: ['seed_question_single', 'seed_question_multi', 'seed_question_sql_index'],
  },
  {
    id: 'seed_exam_upcoming',
    title: 'Đề kiểm tra học kỳ',
    durationMinutes: 45,
    maxAttempts: 1,
    allowReview: false,
    opensAt: new Date('2027-01-05T01:00:00.000Z'),
    closesAt: new Date('2027-01-20T16:59:59.000Z'),
    questionIds: ['seed_question_single', 'seed_question_http_status', 'seed_question_js_array'],
  },
  {
    id: 'seed_exam_closed',
    title: 'Đề thi thử cuối kỳ',
    durationMinutes: 30,
    maxAttempts: 1,
    allowReview: false,
    opensAt: new Date('2026-08-01T01:00:00.000Z'),
    closesAt: new Date('2026-09-30T16:59:59.000Z'),
    questionIds: ['seed_question_single', 'seed_question_multi'],
  },
  // Đề của teacher2 và teacher3 để mỗi tài khoản giáo viên có dữ liệu riêng.
  {
    id: 'seed_exam_teacher2',
    title: 'Đề kiểm tra nhanh - Giáo viên 2',
    durationMinutes: 15,
    maxAttempts: 2,
    allowReview: true,
    opensAt: new Date('2026-01-01T01:00:00.000Z'),
    closesAt: new Date('2026-12-31T16:59:59.000Z'),
    authorId: 'seed_user_teacher2',
    questionIds: ['seed_question_t2_http', 'seed_question_t2_sql'],
  },
  {
    id: 'seed_exam_teacher3',
    title: 'Đề ôn tập - Giáo viên 3',
    durationMinutes: 20,
    maxAttempts: 2,
    allowReview: false,
    opensAt: new Date('2026-01-01T01:00:00.000Z'),
    closesAt: new Date('2026-12-31T16:59:59.000Z'),
    authorId: 'seed_user_teacher3',
    questionIds: ['seed_question_t3_js', 'seed_question_t3_http'],
  },
];

const questionById = new Map(questions.map((question) => [question.id, question]));

function scoreSnapshot(entry: { question: SeedQuestion; chosen: string[] }) {
  const correctIds = new Set(
    entry.question.options.filter((option) => option.correct).map((option) => option.id),
  );
  const chosen = new Set(entry.chosen);
  const isCorrect =
    chosen.size > 0 &&
    chosen.size === correctIds.size &&
    [...chosen].every((optionId) => correctIds.has(optionId));
  return { isCorrect, awardedPoints: isCorrect ? entry.question.points : 0 };
}

async function seedAttempt(spec: SeedAttempt) {
  const snapshot = spec.questions.map((item) => {
    const question = questionById.get(item.questionId);
    if (!question) throw new Error(`Không tìm thấy câu hỏi ${item.questionId}`);
    return { question, chosen: item.chosen, ...scoreSnapshot({ question, chosen: item.chosen }) };
  });
  const maxScore = snapshot.reduce((total, item) => total + item.question.points, 0);
  const score = snapshot.reduce((total, item) => total + item.awardedPoints, 0);

  await prisma.attempt.upsert({
    where: { id: spec.id },
    update: {},
    create: {
      id: spec.id,
      examId: spec.examId,
      studentId: spec.studentId,
      attemptNumber: spec.attemptNumber,
      status: spec.status,
      seed: `${spec.id}-seed`,
      startedAt: spec.startedAt,
      expiresAt: spec.expiresAt,
      submittedAt: spec.submittedAt,
      score,
      maxScore,
      allowReview: spec.allowReview,
      durationSeconds: spec.durationSeconds,
      windowClosesAt: spec.windowClosesAt,
    },
  });

  for (const [index, item] of snapshot.entries()) {
    const attemptQuestionId = `${spec.id}_q${index + 1}`;
    await prisma.attemptQuestion.upsert({
      where: { id: attemptQuestionId },
      update: {},
      create: {
        id: attemptQuestionId,
        attemptId: spec.id,
        sourceQuestionId: item.question.id,
        text: item.question.text,
        type: item.question.type,
        points: item.question.points,
        sortOrder: index + 1,
        awardedPoints: item.awardedPoints,
        isCorrect: item.isCorrect,
      },
    });

    for (const [optionIndex, option] of item.question.options.entries()) {
      await prisma.attemptOption.upsert({
        where: { id: `${attemptQuestionId}_o${optionIndex + 1}` },
        update: {},
        create: {
          id: `${attemptQuestionId}_o${optionIndex + 1}`,
          attemptQuestionId,
          sourceOptionId: option.id,
          text: option.text,
          isCorrect: option.correct,
          sortOrder: optionIndex + 1,
        },
      });
    }

    if (item.chosen.length === 0) continue;
    const selectedOptionIds = item.chosen.map((optionId) => {
      const optionIndex = item.question.options.findIndex((option) => option.id === optionId);
      if (optionIndex < 0)
        throw new Error(`Đáp án ${optionId} không thuộc câu ${item.question.id}`);
      return `${attemptQuestionId}_o${optionIndex + 1}`;
    });
    await prisma.attemptAnswer.upsert({
      where: { attemptQuestionId },
      update: {},
      create: {
        id: `${attemptQuestionId}_answer`,
        attemptId: spec.id,
        attemptQuestionId,
        selectedOptionIds,
        savedAt: spec.startedAt,
      },
    });
  }
}

async function main() {
  const password = await hash(demoPassword, 12);

  const users = [
    {
      id: 'seed_user_admin',
      username: 'admin',
      name: 'Quản trị viên',
      role: 'ADMIN' as const,
      locked: false,
    },
    {
      id: 'seed_user_admin2',
      username: 'admin2',
      name: 'Quản trị viên 2',
      role: 'ADMIN' as const,
      locked: false,
    },
    {
      id: 'seed_user_admin3',
      username: 'admin3',
      name: 'Quản trị viên 3',
      role: 'ADMIN' as const,
      locked: false,
    },
    {
      id: 'seed_user_teacher',
      username: 'teacher',
      name: 'Giáo viên mẫu',
      role: 'TEACHER' as const,
      locked: false,
    },
    {
      id: 'seed_user_teacher2',
      username: 'teacher2',
      name: 'Giáo viên mẫu 2',
      role: 'TEACHER' as const,
      locked: false,
    },
    {
      id: 'seed_user_teacher3',
      username: 'teacher3',
      name: 'Giáo viên mẫu 3',
      role: 'TEACHER' as const,
      locked: false,
    },
    {
      id: 'seed_user_student',
      username: 'student',
      name: 'Học viên mẫu',
      role: 'STUDENT' as const,
      locked: false,
    },
    {
      id: 'seed_user_student2',
      username: 'student2',
      name: 'Lê Minh Châu',
      role: 'STUDENT' as const,
      locked: false,
    },
    {
      id: 'seed_user_student3',
      username: 'student3',
      name: 'Phạm Quốc Bảo',
      role: 'STUDENT' as const,
      locked: false,
    },
    {
      id: 'seed_user_locked',
      username: 'locked',
      name: 'Tài khoản đã khóa',
      role: 'STUDENT' as const,
      locked: true,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {},
      create: {
        id: user.id,
        username: user.username,
        name: user.name,
        passwordHash: password,
        role: user.role,
        locked: user.locked,
      },
    });
  }

  await prisma.class.upsert({
    where: { id: 'seed_class_teacher' },
    update: {},
    create: { id: 'seed_class_teacher', ownerId: 'seed_user_teacher', name: 'Lớp mẫu' },
  });
  for (const studentId of ['seed_user_student', 'seed_user_student2']) {
    await prisma.classMember.upsert({
      where: { classId_studentId: { classId: 'seed_class_teacher', studentId } },
      update: {},
      create: { classId: 'seed_class_teacher', studentId },
    });
  }

  for (const tag of tags) {
    await prisma.tag.upsert({ where: { id: tag.id }, update: {}, create: tag });
  }

  for (const question of questions) {
    await prisma.question.upsert({
      where: { id: question.id },
      update: {},
      create: {
        id: question.id,
        authorId: question.authorId ?? 'seed_user_teacher',
        text: question.text,
        type: question.type,
        points: question.points,
      },
    });

    for (const [index, option] of question.options.entries()) {
      await prisma.questionOption.upsert({
        where: { id: option.id },
        update: {},
        create: {
          id: option.id,
          questionId: question.id,
          text: option.text,
          isCorrect: option.correct,
          sortOrder: index + 1,
        },
      });
    }

    await prisma.questionTag.upsert({
      where: { questionId_tagId: { questionId: question.id, tagId: question.tagId } },
      update: {},
      create: { questionId: question.id, tagId: question.tagId },
    });
  }

  await prisma.question.upsert({
    where: { id: 'seed_question_archived' },
    update: {},
    create: {
      id: 'seed_question_archived',
      authorId: 'seed_user_teacher',
      text: 'Câu hỏi đã lưu trữ để minh họa trạng thái',
      type: 'SINGLE',
      points: 1,
      archivedAt: new Date('2026-02-01T00:00:00.000Z'),
    },
  });

  for (const exam of exams) {
    await prisma.exam.upsert({
      where: { id: exam.id },
      update: {},
      create: {
        id: exam.id,
        authorId: exam.authorId ?? 'seed_user_teacher',
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        maxAttempts: exam.maxAttempts,
        allowReview: exam.allowReview,
        opensAt: exam.opensAt,
        closesAt: exam.closesAt,
      },
    });

    for (const [index, questionId] of exam.questionIds.entries()) {
      await prisma.examQuestion.upsert({
        where: { examId_questionId: { examId: exam.id, questionId } },
        update: {},
        create: { examId: exam.id, questionId, sortOrder: index + 1 },
      });
    }
  }

  // Lượt đã nộp của học viên mẫu: giữ id cũ để dữ liệu hiện có không đổi.
  await prisma.attempt.upsert({
    where: { id: 'seed_attempt_submitted' },
    update: {},
    create: {
      id: 'seed_attempt_submitted',
      examId: 'seed_exam_mock',
      studentId: 'seed_user_student',
      attemptNumber: 1,
      status: 'SUBMITTED',
      seed: 'seed-attempt-1',
      startedAt: demoStartedAt,
      expiresAt: demoExpiresAt,
      submittedAt: demoSubmittedAt,
      score: 2,
      maxScore: 5,
      durationSeconds: 2700,
      windowClosesAt: demoExpiresAt,
    },
  });

  const submittedQuestions = [
    {
      id: 'seed_aq_single',
      sourceQuestionId: 'seed_question_single',
      text: questions[0].text,
      type: 'SINGLE' as const,
      points: 2,
      awardedPoints: 2,
      isCorrect: true,
      options: [
        { id: 'seed_ao_single_a', text: questions[0].options[0].text, correct: true },
        { id: 'seed_ao_single_b', text: questions[0].options[1].text, correct: false },
      ],
    },
    {
      id: 'seed_aq_multi',
      sourceQuestionId: 'seed_question_multi',
      text: questions[1].text,
      type: 'MULTI' as const,
      points: 3,
      awardedPoints: 0,
      isCorrect: false,
      options: [
        { id: 'seed_ao_multi_a', text: questions[1].options[0].text, correct: true },
        { id: 'seed_ao_multi_b', text: questions[1].options[1].text, correct: true },
        { id: 'seed_ao_multi_c', text: questions[1].options[2].text, correct: false },
      ],
    },
  ];

  for (const [index, attemptQuestion] of submittedQuestions.entries()) {
    await prisma.attemptQuestion.upsert({
      where: { id: attemptQuestion.id },
      update: {},
      create: {
        id: attemptQuestion.id,
        attemptId: 'seed_attempt_submitted',
        sourceQuestionId: attemptQuestion.sourceQuestionId,
        text: attemptQuestion.text,
        type: attemptQuestion.type,
        points: attemptQuestion.points,
        sortOrder: index + 1,
        awardedPoints: attemptQuestion.awardedPoints,
        isCorrect: attemptQuestion.isCorrect,
      },
    });

    for (const [optionIndex, option] of attemptQuestion.options.entries()) {
      await prisma.attemptOption.upsert({
        where: { id: option.id },
        update: {},
        create: {
          id: option.id,
          attemptQuestionId: attemptQuestion.id,
          text: option.text,
          isCorrect: option.correct,
          sortOrder: optionIndex + 1,
        },
      });
    }
  }

  for (const answer of [
    {
      id: 'seed_answer_single',
      attemptQuestionId: 'seed_aq_single',
      selectedOptionIds: ['seed_ao_single_a'],
    },
    {
      id: 'seed_answer_multi',
      attemptQuestionId: 'seed_aq_multi',
      selectedOptionIds: ['seed_ao_multi_a'],
    },
  ]) {
    await prisma.attemptAnswer.upsert({
      where: { attemptQuestionId: answer.attemptQuestionId },
      update: {},
      create: {
        id: answer.id,
        attemptId: 'seed_attempt_submitted',
        attemptQuestionId: answer.attemptQuestionId,
        selectedOptionIds: answer.selectedOptionIds,
      },
    });
  }

  const extraAttempts: SeedAttempt[] = [
    {
      id: 'seed_attempt_review',
      examId: 'seed_exam_review',
      studentId: 'seed_user_student',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-05-10T02:00:00.000Z'),
      expiresAt: new Date('2026-05-10T02:20:00.000Z'),
      submittedAt: new Date('2026-05-10T02:15:00.000Z'),
      allowReview: true,
      durationSeconds: 1200,
      windowClosesAt: new Date('2026-05-10T02:20:00.000Z'),
      questions: [
        { questionId: 'seed_question_single', chosen: ['seed_option_single_a'] },
        {
          questionId: 'seed_question_multi',
          chosen: ['seed_option_multi_a', 'seed_option_multi_b'],
        },
        { questionId: 'seed_question_sql_index', chosen: ['seed_option_index_a'] },
      ],
    },
    {
      id: 'seed_attempt_student2_mock',
      examId: 'seed_exam_mock',
      studentId: 'seed_user_student2',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-03-03T01:00:00.000Z'),
      expiresAt: new Date('2026-03-03T01:30:00.000Z'),
      submittedAt: new Date('2026-03-03T01:24:00.000Z'),
      allowReview: false,
      durationSeconds: 1800,
      windowClosesAt: new Date('2026-03-03T01:30:00.000Z'),
      questions: [
        { questionId: 'seed_question_single', chosen: ['seed_option_single_a'] },
        {
          questionId: 'seed_question_multi',
          chosen: ['seed_option_multi_a', 'seed_option_multi_b'],
        },
      ],
    },
    {
      id: 'seed_attempt_student3_mock',
      examId: 'seed_exam_mock',
      studentId: 'seed_user_student3',
      attemptNumber: 1,
      status: 'EXPIRED',
      startedAt: new Date('2026-03-04T01:00:00.000Z'),
      expiresAt: new Date('2026-03-04T01:30:00.000Z'),
      submittedAt: new Date('2026-03-04T01:30:00.000Z'),
      allowReview: false,
      durationSeconds: 1800,
      windowClosesAt: new Date('2026-03-04T01:30:00.000Z'),
      questions: [
        { questionId: 'seed_question_single', chosen: ['seed_option_single_a'] },
        { questionId: 'seed_question_multi', chosen: [] },
      ],
    },
    {
      id: 'seed_attempt_student2_review',
      examId: 'seed_exam_review',
      studentId: 'seed_user_student2',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-05-11T02:00:00.000Z'),
      expiresAt: new Date('2026-05-11T02:20:00.000Z'),
      submittedAt: new Date('2026-05-11T02:18:00.000Z'),
      allowReview: true,
      durationSeconds: 1200,
      windowClosesAt: new Date('2026-05-11T02:20:00.000Z'),
      questions: [
        { questionId: 'seed_question_single', chosen: ['seed_option_single_a'] },
        {
          questionId: 'seed_question_multi',
          chosen: ['seed_option_multi_a', 'seed_option_multi_b'],
        },
        { questionId: 'seed_question_sql_index', chosen: ['seed_option_index_b'] },
      ],
    },
    {
      id: 'seed_attempt_student3_closed',
      examId: 'seed_exam_closed',
      studentId: 'seed_user_student3',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-09-10T01:00:00.000Z'),
      expiresAt: new Date('2026-09-10T01:30:00.000Z'),
      submittedAt: new Date('2026-09-10T01:22:00.000Z'),
      allowReview: false,
      durationSeconds: 1800,
      windowClosesAt: new Date('2026-09-10T01:30:00.000Z'),
      questions: [
        { questionId: 'seed_question_single', chosen: ['seed_option_single_a'] },
        {
          questionId: 'seed_question_multi',
          chosen: ['seed_option_multi_a', 'seed_option_multi_b'],
        },
      ],
    },
    {
      id: 'seed_attempt_t2_exam',
      examId: 'seed_exam_teacher2',
      studentId: 'seed_user_student2',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-11-20T02:00:00.000Z'),
      expiresAt: new Date('2026-11-20T02:15:00.000Z'),
      submittedAt: new Date('2026-11-20T02:12:00.000Z'),
      allowReview: true,
      durationSeconds: 900,
      windowClosesAt: new Date('2026-11-20T02:15:00.000Z'),
      questions: [
        { questionId: 'seed_question_t2_http', chosen: ['seed_option_t2_http_a'] },
        { questionId: 'seed_question_t2_sql', chosen: ['seed_option_t2_sql_b'] },
      ],
    },
    {
      id: 'seed_attempt_t3_exam',
      examId: 'seed_exam_teacher3',
      studentId: 'seed_user_student3',
      attemptNumber: 1,
      status: 'SUBMITTED',
      startedAt: new Date('2026-11-21T02:00:00.000Z'),
      expiresAt: new Date('2026-11-21T02:20:00.000Z'),
      submittedAt: new Date('2026-11-21T02:17:00.000Z'),
      allowReview: false,
      durationSeconds: 1200,
      windowClosesAt: new Date('2026-11-21T02:20:00.000Z'),
      questions: [
        { questionId: 'seed_question_t3_js', chosen: ['seed_option_t3_js_a'] },
        { questionId: 'seed_question_t3_http', chosen: ['seed_option_t3_http_a'] },
      ],
    },
  ];

  for (const attempt of extraAttempts) {
    await seedAttempt(attempt);
  }

  for (const login of [
    { id: 'seed_login_ok', success: true },
    { id: 'seed_login_fail', success: false },
  ]) {
    await prisma.loginAttempt.upsert({
      where: { id: login.id },
      update: {},
      create: { id: login.id, username: 'demo', ip: '127.0.0.1', success: login.success },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    tags: await prisma.tag.count(),
    questions: await prisma.question.count(),
    exams: await prisma.exam.count(),
    attempts: await prisma.attempt.count(),
    attemptQuestions: await prisma.attemptQuestion.count(),
    attemptOptions: await prisma.attemptOption.count(),
    attemptAnswers: await prisma.attemptAnswer.count(),
    loginAttempts: await prisma.loginAttempt.count(),
  };

  console.log(JSON.stringify(counts));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'seed lỗi');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
