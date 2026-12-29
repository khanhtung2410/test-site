import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  buildQuestionStats,
  type AttemptSummary,
  type OptionGroupRow,
  type QuestionGroupRow,
} from '@/features/exams/lib/question-stats';

const summary: AttemptSummary = { terminal: 4, submitted: 3, expired: 1, students: 2 };

function questionRow(overrides: Partial<QuestionGroupRow> = {}): QuestionGroupRow {
  return {
    sourceQuestionId: 'q1',
    fingerprint: 'fp1',
    text: 'Câu 1',
    type: 'SINGLE',
    points: 1,
    examOrder: 0,
    attempts: 0,
    correct: 0,
    blank: 0,
    latestAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function optionRow(overrides: Partial<OptionGroupRow> = {}): OptionGroupRow {
  return {
    sourceQuestionId: 'q1',
    fingerprint: 'fp1',
    sourceOptionId: 'o1',
    text: 'A',
    isCorrect: true,
    picks: 0,
    ...overrides,
  };
}

describe('buildQuestionStats', () => {
  it('SINGLE: tính tỉ lệ đúng, sai, bỏ trống và đáp án sai bị chọn nhiều nhất', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 4, correct: 2, blank: 1 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 2 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 1 }),
        optionRow({ sourceOptionId: 'o3', text: 'C', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.summary).toEqual(summary);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]).toMatchObject({
      text: 'Câu 1',
      type: 'SINGLE',
      points: 1,
      versionIndex: 1,
      versionCount: 1,
      sourceDeleted: false,
      attempts: 4,
      correct: 2,
      wrong: 1,
      blank: 1,
      correctRate: 0.5,
    });
    expect(result.questions[0].topWrong).toEqual({ texts: ['B'], picks: 1, rate: 0.25 });
    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 2, rate: 0.5 },
      { text: 'B', isCorrect: false, picks: 1, rate: 0.25 },
      { text: 'C', isCorrect: false, picks: 0, rate: 0 },
    ]);
  });

  it('MULTI: đếm từng phương án sai, không gộp thành tổ hợp', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ type: 'MULTI', attempts: 6, correct: 2, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 2 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 4 }),
        optionRow({ sourceOptionId: 'o3', text: 'C', isCorrect: false, picks: 3 }),
        optionRow({ sourceOptionId: 'o4', text: 'D', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0]).toMatchObject({ attempts: 6, correct: 2, wrong: 4, blank: 0 });
    expect(result.questions[0].topWrong).toEqual({ texts: ['B'], picks: 4, rate: 4 / 6 });
    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 2, rate: 2 / 6 },
      { text: 'B', isCorrect: false, picks: 4, rate: 4 / 6 },
      { text: 'C', isCorrect: false, picks: 3, rate: 3 / 6 },
      { text: 'D', isCorrect: false, picks: 0, rate: 0 },
    ]);
  });

  it('hòa giữa hai phương án sai: liệt kê đủ cả hai', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ type: 'MULTI', attempts: 5, correct: 1, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 1 }),
        optionRow({ sourceOptionId: 'o2', text: 'C', isCorrect: false, picks: 3 }),
        optionRow({ sourceOptionId: 'o3', text: 'B', isCorrect: false, picks: 3 }),
      ],
    });

    expect(result.questions[0].topWrong).toEqual({
      texts: ['B', 'C'],
      picks: 3,
      rate: 3 / 5,
    });
  });

  it('không có phương án sai nào được chọn: topWrong là null', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 3, correct: 3, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 3 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0].wrong).toBe(0);
    expect(result.questions[0].topWrong).toBeNull();
  });

  it('không có lượt nào: không chia cho 0, mọi tỉ lệ bằng 0', () => {
    const result = buildQuestionStats({
      summary: { terminal: 0, submitted: 0, expired: 0, students: 0 },
      questions: [questionRow({ attempts: 0, correct: 0, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 0 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0]).toMatchObject({
      attempts: 0,
      correct: 0,
      wrong: 0,
      blank: 0,
      correctRate: 0,
      topWrong: null,
    });
    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 0, rate: 0 },
      { text: 'B', isCorrect: false, picks: 0, rate: 0 },
    ]);
  });

  it('hai phiên bản của cùng câu: đứng cạnh nhau, phiên bản mới nhất trước', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q2',
          fingerprint: 'fp-q2',
          text: 'Câu 2',
          examOrder: 1,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-old',
          text: 'Câu 1 cũ',
          examOrder: 0,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-new',
          text: 'Câu 1 mới',
          examOrder: 0,
          latestAt: '2026-12-02T00:00:00.000Z',
        }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual(['Câu 1 mới', 'Câu 1 cũ', 'Câu 2']);
    expect(result.questions.map((item) => [item.versionIndex, item.versionCount])).toEqual([
      [1, 2],
      [2, 2],
      [1, 1],
    ]);
    expect(new Set(result.questions.map((item) => item.key)).size).toBe(3);
  });

  it('câu bị bỏ khỏi đề và câu gốc bị xóa nằm cuối, theo văn bản', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q-removed',
          fingerprint: 'fp-removed',
          text: 'Removed question',
          examOrder: null,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q-active',
          fingerprint: 'fp-active',
          text: 'Active question',
          examOrder: 0,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: null,
          fingerprint: 'fp-deleted',
          text: 'Deleted question',
          examOrder: null,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual([
      'Active question',
      'Deleted question',
      'Removed question',
    ]);
    const deleted = result.questions.find((item) => item.text === 'Deleted question');
    expect(deleted?.sourceDeleted).toBe(true);
    expect(result.questions.find((item) => item.text === 'Removed question')?.sourceDeleted).toBe(
      false,
    );
  });

  it('câu bỏ trống nhiều: bỏ trống không bị tính là lựa chọn sai', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 5, correct: 1, blank: 3 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 1 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 1 }),
      ],
    });

    expect(result.questions[0]).toMatchObject({
      attempts: 5,
      correct: 1,
      blank: 3,
      wrong: 1,
      correctRate: 0.2,
    });
    expect(result.questions[0].topWrong).toEqual({ texts: ['B'], picks: 1, rate: 0.2 });
  });

  it('đúng 100 phần trăm: wrong và topWrong đều rỗng', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 2, correct: 2, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 2 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0]).toMatchObject({
      attempts: 2,
      correct: 2,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      topWrong: null,
    });
  });

  it('phương án không ai chọn vẫn xuất hiện với picks = 0', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 1, correct: 1, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 1 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: false, picks: 0 }),
        optionRow({ sourceOptionId: 'o3', text: 'C', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 1, rate: 1 },
      { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      { text: 'C', isCorrect: false, picks: 0, rate: 0 },
    ]);
  });
});

type VersionSeed = {
  text: string;
  type: 'SINGLE' | 'MULTI';
  points: number;
  latestAtOffset: number;
  attempts: number;
  correct: number;
  blank: number;
  options: { text: string; isCorrect: boolean; picks: number }[];
};

const optionTexts = ['A', 'B', 'C', 'D'];

const arbVersionShape: fc.Arbitrary<VersionSeed> = fc
  .record({
    type: fc.constantFrom<'SINGLE' | 'MULTI'>('SINGLE', 'MULTI'),
    optionCount: fc.integer({ min: 2, max: 4 }),
    blank: fc.integer({ min: 0, max: 3 }),
    selectionCount: fc.integer({ min: 0, max: 8 }),
  })
  .chain(({ type, optionCount, blank, selectionCount }) => {
    const correctIndexes =
      type === 'SINGLE'
        ? fc.integer({ min: 0, max: optionCount - 1 }).map((index) => [index])
        : fc.uniqueArray(fc.integer({ min: 0, max: optionCount - 1 }), {
            minLength: 1,
            maxLength: optionCount,
          });
    const selections =
      type === 'SINGLE'
        ? fc
            .array(fc.integer({ min: 0, max: optionCount - 1 }), {
              minLength: selectionCount,
              maxLength: selectionCount,
            })
            .map((items) => items.map((index) => [index]))
        : fc.array(
            fc.uniqueArray(fc.integer({ min: 0, max: optionCount - 1 }), {
              minLength: 1,
              maxLength: optionCount,
            }),
            { minLength: selectionCount, maxLength: selectionCount },
          );

    return fc
      .record({
        correctIndexes,
        selections,
        text: fc.constantFrom('Câu một', 'Câu hai', 'Câu ba', 'Deleted', 'Z'),
        points: fc.integer({ min: 1, max: 10 }),
        latestAtOffset: fc.integer({ min: 0, max: 5 }),
      })
      .map(({ correctIndexes, selections, text, points, latestAtOffset }) => {
        const correctSet = new Set(correctIndexes);
        const picks = Array.from({ length: optionCount }, () => 0);
        let correct = 0;
        for (const selected of selections) {
          for (const index of selected) picks[index] += 1;
          if (
            selected.length === correctSet.size &&
            selected.every((index) => correctSet.has(index))
          ) {
            correct += 1;
          }
        }
        return {
          text,
          type,
          points,
          latestAtOffset,
          attempts: blank + selections.length,
          correct,
          blank,
          options: optionTexts.slice(0, optionCount).map((optionText, index) => ({
            text: optionText,
            isCorrect: correctSet.has(index),
            picks: picks[index],
          })),
        };
      });
  });

type StatsInput = {
  summary: AttemptSummary;
  questions: QuestionGroupRow[];
  options: OptionGroupRow[];
};

const arbInput: fc.Arbitrary<StatsInput> = fc
  .record({
    active: fc.array(
      fc.record({
        versions: fc.array(arbVersionShape, { minLength: 1, maxLength: 3 }),
        examOrder: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
      }),
      { maxLength: 4 },
    ),
    deleted: fc.array(arbVersionShape, { maxLength: 3 }),
  })
  .map(({ active, deleted }) => {
    const questions: QuestionGroupRow[] = [];
    const options: OptionGroupRow[] = [];

    active.forEach((entity, entityIndex) => {
      const sourceQuestionId = `q-${entityIndex}`;
      entity.versions.forEach((version, versionIndex) => {
        const fingerprint = `fp-${entityIndex}-${versionIndex}`;
        questions.push({
          sourceQuestionId,
          fingerprint,
          text: version.text,
          type: version.type,
          points: version.points,
          examOrder: entity.examOrder,
          attempts: version.attempts,
          correct: version.correct,
          blank: version.blank,
          latestAt: `2026-12-${String(10 + version.latestAtOffset).padStart(2, '0')}T00:00:00.000Z`,
        });
        version.options.forEach((option, optionIndex) => {
          options.push({
            sourceQuestionId,
            fingerprint,
            sourceOptionId: `opt-${entityIndex}-${versionIndex}-${optionIndex}`,
            text: option.text,
            isCorrect: option.isCorrect,
            picks: option.picks,
          });
        });
      });
    });

    deleted.forEach((version, versionIndex) => {
      const fingerprint = `deleted-fp-${versionIndex}`;
      questions.push({
        sourceQuestionId: null,
        fingerprint,
        text: version.text,
        type: version.type,
        points: version.points,
        examOrder: null,
        attempts: version.attempts,
        correct: version.correct,
        blank: version.blank,
        latestAt: `2026-12-${String(10 + version.latestAtOffset).padStart(2, '0')}T00:00:00.000Z`,
      });
      version.options.forEach((option, optionIndex) => {
        options.push({
          sourceQuestionId: null,
          fingerprint,
          sourceOptionId: `deleted-opt-${versionIndex}-${optionIndex}`,
          text: option.text,
          isCorrect: option.isCorrect,
          picks: option.picks,
        });
      });
    });

    return { summary: { terminal: 1, submitted: 1, expired: 0, students: 1 }, questions, options };
  });

function reorder<T>(rows: readonly T[], ranks: readonly number[]): T[] {
  return rows
    .map((row, index) => ({ row, rank: ranks[index % ranks.length] }))
    .sort((a, b) => a.rank - b.rank)
    .map((item) => item.row);
}

describe('buildQuestionStats property', () => {
  it('giữ các bất biến đếm và topWrong chỉ gồm phương án sai', async () => {
    await fc.assert(
      fc.property(arbInput, (input) => {
        const result = buildQuestionStats(input);

        for (const question of result.questions) {
          expect(question.correct + question.wrong + question.blank).toBe(question.attempts);
          expect(question.correctRate).toBeGreaterThanOrEqual(0);
          expect(question.correctRate).toBeLessThanOrEqual(1);

          for (const option of question.options) {
            expect(option.picks).toBeLessThanOrEqual(question.attempts);
            expect(option.rate).toBeGreaterThanOrEqual(0);
            expect(option.rate).toBeLessThanOrEqual(1);
          }

          if (question.type === 'SINGLE') {
            const picks = question.options.reduce((sum, option) => sum + option.picks, 0);
            expect(picks).toBeLessThanOrEqual(question.attempts);
          }

          const wrongOptions = question.options.filter((option) => !option.isCorrect);
          const maxWrongPicks = Math.max(0, ...wrongOptions.map((option) => option.picks));
          if (question.topWrong === null) {
            expect(maxWrongPicks).toBe(0);
          } else {
            expect(question.topWrong.picks).toBe(maxWrongPicks);
            expect(question.topWrong.texts).toEqual(
              wrongOptions
                .filter((option) => option.picks === maxWrongPicks)
                .map((option) => option.text)
                .sort(),
            );
            expect(question.topWrong.texts.length).toBeGreaterThan(0);
            expect(question.topWrong.rate).toBeCloseTo(maxWrongPicks / question.attempts);
            for (const text of question.topWrong.texts) {
              expect(
                wrongOptions.some(
                  (option) => option.text === text && option.picks === maxWrongPicks,
                ),
              ).toBe(true);
            }
          }
        }
      }),
      { seed: 20261225, numRuns: 150 },
    );
  });

  it('đổi thứ tự dòng đầu vào không đổi kết quả', async () => {
    await fc.assert(
      fc.property(
        arbInput,
        fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 10 }),
        (input, ranks) => {
          const baseline = buildQuestionStats(input);
          const reordered = buildQuestionStats({
            summary: input.summary,
            questions: reorder(input.questions, ranks),
            options: reorder(input.options, ranks),
          });
          expect(reordered).toEqual(baseline);
        },
      ),
      { seed: 20261225, numRuns: 100 },
    );
  });
});
