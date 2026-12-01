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

const opensAt = new Date('2026-01-05T01:00:00.000Z');
const closesAt = new Date('2026-12-31T16:59:59.000Z');

async function main() {
  const password = await hash('Demo@12345', 12);

  await prisma.user.upsert({
    where: { id: 'seed_user_admin' },
    update: {},
    create: {
      id: 'seed_user_admin',
      username: 'admin',
      name: 'Quản trị viên',
      passwordHash: password,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { id: 'seed_user_teacher' },
    update: {},
    create: {
      id: 'seed_user_teacher',
      username: 'teacher',
      name: 'Giáo viên mẫu',
      passwordHash: password,
      role: 'TEACHER',
    },
  });

  await prisma.user.upsert({
    where: { id: 'seed_user_student' },
    update: {},
    create: {
      id: 'seed_user_student',
      username: 'student',
      name: 'Học viên mẫu',
      passwordHash: password,
      role: 'STUDENT',
    },
  });

  for (const [id, name] of [
    ['seed_tag_sql', 'SQL'],
    ['seed_tag_http', 'HTTP'],
  ] as const) {
    await prisma.tag.upsert({ where: { id }, update: {}, create: { id, name } });
  }

  const questions = [
    {
      id: 'seed_question_single',
      text: 'Câu nào là khóa chính trong bảng?',
      type: 'SINGLE' as const,
      points: 2,
      tagId: 'seed_tag_sql',
      options: [
        {
          id: 'seed_option_single_a',
          text: 'Khóa chính định danh duy nhất mỗi hàng',
          correct: true,
        },
        { id: 'seed_option_single_b', text: 'Khóa chính cho phép trùng giá trị', correct: false },
      ],
    },
    {
      id: 'seed_question_multi',
      text: 'Phương thức HTTP nào thường dùng để đọc dữ liệu?',
      type: 'MULTI' as const,
      points: 3,
      tagId: 'seed_tag_http',
      options: [
        { id: 'seed_option_multi_a', text: 'GET', correct: true },
        { id: 'seed_option_multi_b', text: 'HEAD', correct: true },
        { id: 'seed_option_multi_c', text: 'DELETE', correct: false },
      ],
    },
  ] as const;

  for (const question of questions) {
    await prisma.question.upsert({
      where: { id: question.id },
      update: {},
      create: {
        id: question.id,
        authorId: 'seed_user_teacher',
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

  await prisma.exam.upsert({
    where: { id: 'seed_exam_mock' },
    update: {},
    create: {
      id: 'seed_exam_mock',
      authorId: 'seed_user_teacher',
      title: 'Đề minh họa cơ sở dữ liệu',
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt,
      closesAt,
    },
  });

  for (const [index, questionId] of ['seed_question_single', 'seed_question_multi'].entries()) {
    await prisma.examQuestion.upsert({
      where: { examId_questionId: { examId: 'seed_exam_mock', questionId } },
      update: {},
      create: { examId: 'seed_exam_mock', questionId, sortOrder: index + 1 },
    });
  }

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
      startedAt: new Date('2026-03-02T01:00:00.000Z'),
      expiresAt: new Date('2026-03-02T01:30:00.000Z'),
      submittedAt: new Date('2026-03-02T01:20:00.000Z'),
      score: 2,
      maxScore: 5,
    },
  });

  const attemptQuestions = [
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

  for (const [index, attemptQuestion] of attemptQuestions.entries()) {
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

  await prisma.attemptAnswer.upsert({
    where: {
      attemptId_attemptQuestionId: {
        attemptId: 'seed_attempt_submitted',
        attemptQuestionId: 'seed_aq_single',
      },
    },
    update: {},
    create: {
      id: 'seed_answer_single',
      attemptId: 'seed_attempt_submitted',
      attemptQuestionId: 'seed_aq_single',
      selectedOptionIds: ['seed_ao_single_a'],
    },
  });

  await prisma.attemptAnswer.upsert({
    where: {
      attemptId_attemptQuestionId: {
        attemptId: 'seed_attempt_submitted',
        attemptQuestionId: 'seed_aq_multi',
      },
    },
    update: {},
    create: {
      id: 'seed_answer_multi',
      attemptId: 'seed_attempt_submitted',
      attemptQuestionId: 'seed_aq_multi',
      selectedOptionIds: ['seed_ao_multi_a'],
    },
  });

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
