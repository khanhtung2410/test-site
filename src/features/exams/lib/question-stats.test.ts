import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { QuestionType } from '@/constants/statuses';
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
      questionNumber: 1,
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
    expect(result.questions.map((item) => item.questionNumber)).toEqual([1, 1, 2]);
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

  it('sắp theo examOrder trước, không theo thứ tự chữ cái; câu đã bỏ nằm cuối', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({ sourceQuestionId: 'q-a', fingerprint: 'fp-a', text: 'Alpha', examOrder: 2 }),
        questionRow({ sourceQuestionId: 'q-z', fingerprint: 'fp-z', text: 'Zulu', examOrder: 0 }),
        questionRow({ sourceQuestionId: 'q-m', fingerprint: 'fp-m', text: 'Mike', examOrder: 1 }),
        questionRow({
          sourceQuestionId: 'q-r1',
          fingerprint: 'fp-r1',
          text: 'Alpha removed',
          examOrder: null,
        }),
        questionRow({
          sourceQuestionId: 'q-r2',
          fingerprint: 'fp-r2',
          text: 'Beta removed',
          examOrder: null,
        }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual([
      'Zulu',
      'Mike',
      'Alpha',
      'Alpha removed',
      'Beta removed',
    ]);
  });

  it('hai câu cùng examOrder xếp theo văn bản', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({ sourceQuestionId: 'q-z', fingerprint: 'fp-z', text: 'Zeta', examOrder: 1 }),
        questionRow({ sourceQuestionId: 'q-a', fingerprint: 'fp-a', text: 'Alpha', examOrder: 1 }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual(['Alpha', 'Zeta']);
  });

  it('MULTI sai một phần nhưng không chọn phương án sai nào: topWrong là null', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ type: 'MULTI', attempts: 2, correct: 0, blank: 0 })],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 2 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: true, picks: 0 }),
        optionRow({ sourceOptionId: 'o3', text: 'C', isCorrect: false, picks: 0 }),
      ],
    });

    expect(result.questions[0]).toMatchObject({ attempts: 2, correct: 0, wrong: 2, blank: 0 });
    expect(result.questions[0].topWrong).toBeNull();
  });

  it('so sánh latestAt theo thời điểm thực, không theo chuỗi; hòa thì theo fingerprint', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-offset',
          text: 'Theo offset',
          latestAt: '2026-12-01T01:00:00+07:00',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-newer',
          text: 'Mới hơn',
          latestAt: '2026-12-01T00:30:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-b',
          text: 'Bản B',
          latestAt: '2026-12-01T00:30:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-a',
          text: 'Bản A',
          latestAt: '2026-12-01T00:30:00.000Z',
        }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual([
      'Bản A',
      'Bản B',
      'Mới hơn',
      'Theo offset',
    ]);
  });

  it('latestAt không hợp lệ bị từ chối thay vì âm thầm coi là mốc 0', () => {
    expect(() =>
      buildQuestionStats({
        summary,
        questions: [questionRow({ latestAt: 'khong-phai-thoi-gian' })],
        options: [],
      }),
    ).toThrow(/latestAt/);
  });

  it('gộp phương án cùng nội dung khi sourceOptionId đổi giữa các lượt', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 4, correct: 3, blank: 0 })],
      options: [
        optionRow({
          sourceOptionId: 'o-old',
          text: 'A',
          isCorrect: true,
          picks: 2,
        }),
        optionRow({
          sourceOptionId: 'o-new',
          text: 'A',
          isCorrect: true,
          picks: 1,
        }),
        optionRow({ sourceOptionId: 'o-b', text: 'B', isCorrect: false, picks: 1 }),
      ],
    });

    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 3, rate: 0.75 },
      { text: 'B', isCorrect: false, picks: 1, rate: 0.25 },
    ]);
    expect(result.questions[0].topWrong).toEqual({ texts: ['B'], picks: 1, rate: 0.25 });
  });

  it('bỏ qua phương án mồ côi không có câu tương ứng', () => {
    const result = buildQuestionStats({
      summary,
      questions: [questionRow({ attempts: 1, correct: 1, blank: 0 })],
      options: [
        optionRow({ sourceQuestionId: 'q1', fingerprint: 'fp1', text: 'A', picks: 1 }),
        optionRow({
          sourceQuestionId: 'q-khac',
          fingerprint: 'fp-khac',
          text: 'Mồ côi',
          isCorrect: false,
          picks: 99,
        }),
      ],
    });

    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 1, rate: 1 },
    ]);
  });

  it('gộp hàng trùng khóa, lấy examOrder và latestAt đúng, rồi xếp phiên bản theo latestAt gộp', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-merge',
          text: 'Bản gộp',
          examOrder: null,
          attempts: 2,
          correct: 1,
          blank: 0,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-merge',
          text: 'Bản gộp',
          examOrder: 2,
          attempts: 1,
          correct: 1,
          blank: 0,
          latestAt: '2026-12-03T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-middle',
          text: 'Bản giữa',
          examOrder: 1,
          attempts: 1,
          correct: 1,
          blank: 0,
          latestAt: '2026-12-02T00:00:00.000Z',
        }),
      ],
      options: [
        optionRow({ fingerprint: 'fp-merge', text: 'A', isCorrect: true, picks: 1 }),
        optionRow({
          sourceOptionId: 'o-new',
          fingerprint: 'fp-merge',
          text: 'A',
          isCorrect: true,
          picks: 1,
        }),
        optionRow({
          fingerprint: 'fp-merge',
          text: 'B',
          isCorrect: false,
          picks: 1,
        }),
      ],
    });

    expect(result.questions.map((item) => item.text)).toEqual(['Bản gộp', 'Bản giữa']);
    expect(result.questions[0]).toMatchObject({
      attempts: 3,
      correct: 2,
      blank: 0,
      wrong: 1,
      versionIndex: 1,
      versionCount: 2,
    });
    expect(result.questions[0].topWrong).toEqual({ texts: ['B'], picks: 1, rate: 1 / 3 });
  });

  it('cùng fingerprint nhưng khác sourceQuestionId: không trộn câu đang có và câu gốc đã xóa', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'same-fp',
          text: 'Con',
          attempts: 1,
          correct: 1,
          blank: 0,
        }),
        questionRow({
          sourceQuestionId: null,
          fingerprint: 'same-fp',
          text: 'Đã xóa',
          examOrder: null,
          attempts: 1,
          correct: 0,
          blank: 0,
        }),
      ],
      options: [
        optionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'same-fp',
          text: 'A',
          isCorrect: true,
          picks: 1,
        }),
        optionRow({
          sourceQuestionId: null,
          fingerprint: 'same-fp',
          text: 'A',
          isCorrect: false,
          picks: 1,
        }),
      ],
    });

    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].options).toEqual([
      { text: 'A', isCorrect: true, picks: 1, rate: 1 },
    ]);
    expect(result.questions[1].sourceDeleted).toBe(true);
    expect(result.questions[1].options).toEqual([
      { text: 'A', isCorrect: false, picks: 1, rate: 1 },
    ]);
  });

  it('nhiều bản của câu gốc đã xóa tách riêng vì sourceQuestionId đã thành null', () => {
    const result = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: null,
          fingerprint: 'deleted-1',
          text: 'Đã xóa một',
          examOrder: null,
        }),
        questionRow({
          sourceQuestionId: null,
          fingerprint: 'deleted-2',
          text: 'Đã xóa hai',
          examOrder: null,
        }),
      ],
      options: [],
    });

    expect(result.questions.map((item) => item.text)).toEqual(['Đã xóa hai', 'Đã xóa một']);
    expect(result.questions.every((item) => item.sourceDeleted)).toBe(true);
    expect(result.questions.map((item) => item.versionCount)).toEqual([1, 1]);
  });
});

type VersionSeed = {
  text: string;
  type: QuestionType;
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
    type: fc.constantFrom<QuestionType>('SINGLE', 'MULTI'),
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

function expectedQuestion(row: QuestionGroupRow, allOptions: OptionGroupRow[]) {
  const attempts = row.attempts;
  const picksByOption = new Map<string, { text: string; isCorrect: boolean; picks: number }>();
  for (const option of allOptions) {
    if (
      option.sourceQuestionId !== row.sourceQuestionId ||
      option.fingerprint !== row.fingerprint
    ) {
      continue;
    }
    const key = `${option.text}\u0000${option.isCorrect ? '1' : '0'}`;
    const existing = picksByOption.get(key);
    if (existing) {
      existing.picks += option.picks;
    } else {
      picksByOption.set(key, {
        text: option.text,
        isCorrect: option.isCorrect,
        picks: option.picks,
      });
    }
  }
  const options = Array.from(picksByOption.values())
    .map((option) => ({
      ...option,
      rate: attempts > 0 ? option.picks / attempts : 0,
    }))
    .sort((a, b) => {
      if (a.text < b.text) return -1;
      if (a.text > b.text) return 1;
      return Number(a.isCorrect) - Number(b.isCorrect);
    });
  const wrongOptions = options.filter((option) => !option.isCorrect);
  const maxWrongPicks = wrongOptions.reduce((max, option) => Math.max(max, option.picks), 0);
  const topWrong =
    maxWrongPicks > 0
      ? {
          texts: wrongOptions
            .filter((option) => option.picks === maxWrongPicks)
            .map((option) => option.text)
            .sort(),
          picks: maxWrongPicks,
          rate: attempts > 0 ? maxWrongPicks / attempts : 0,
        }
      : null;

  return {
    text: row.text,
    type: row.type,
    points: row.points,
    sourceDeleted: row.sourceQuestionId === null,
    attempts,
    correct: row.correct,
    wrong: attempts - row.correct - row.blank,
    blank: row.blank,
    correctRate: attempts > 0 ? row.correct / attempts : 0,
    options,
    topWrong,
  };
}

function comparableQuestion(question: ReturnType<typeof buildQuestionStats>['questions'][number]) {
  return {
    text: question.text,
    type: question.type,
    points: question.points,
    sourceDeleted: question.sourceDeleted,
    attempts: question.attempts,
    correct: question.correct,
    wrong: question.wrong,
    blank: question.blank,
    correctRate: question.correctRate,
    options: question.options,
    topWrong: question.topWrong,
  };
}

function sortComparable(items: ReturnType<typeof comparableQuestion>[]) {
  return [...items].sort((a, b) => {
    const aKey = JSON.stringify(a);
    const bKey = JSON.stringify(b);
    return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
  });
}

describe('buildQuestionStats property', () => {
  it('khớp chính xác số đếm, tỉ lệ và topWrong tính lại từ input', async () => {
    await fc.assert(
      fc.property(arbInput, (input) => {
        const result = buildQuestionStats(input);
        const expected = input.questions.map((row) => expectedQuestion(row, input.options));
        expect(sortComparable(result.questions.map(comparableQuestion))).toEqual(
          sortComparable(expected),
        );

        const numberByEntity = new Map<string, number>();
        for (const question of result.questions) {
          const entityKey = question.key.startsWith('question:')
            ? question.key.split(':').slice(0, 2).join(':')
            : question.key;
          const existingNumber = numberByEntity.get(entityKey);
          if (existingNumber === undefined) {
            numberByEntity.set(entityKey, question.questionNumber);
          } else {
            expect(question.questionNumber).toBe(existingNumber);
          }
          expect(question.questionNumber).toBeGreaterThanOrEqual(1);
        }
        const distinctNumbers = [...new Set(result.questions.map((item) => item.questionNumber))];
        expect(distinctNumbers).toHaveLength(numberByEntity.size);
        expect(distinctNumbers).toEqual(distinctNumbers.map((_, index) => index + 1));

        for (const question of result.questions) {
          expect(question.correct + question.wrong + question.blank).toBe(question.attempts);
          expect(question.correctRate).toBe(
            question.attempts > 0 ? question.correct / question.attempts : 0,
          );

          for (const option of question.options) {
            expect(option.picks).toBeLessThanOrEqual(question.attempts);
            expect(option.rate).toBe(question.attempts > 0 ? option.picks / question.attempts : 0);
          }

          if (question.type === 'SINGLE') {
            const picks = question.options.reduce((sum, option) => sum + option.picks, 0);
            expect(picks).toBe(question.attempts - question.blank);
          }

          if (question.attempts === 0) {
            expect(question.correctRate).toBe(0);
            expect(question.topWrong).toBeNull();
            for (const option of question.options) {
              expect(option.rate).toBe(0);
            }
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
            expect(question.topWrong.rate).toBe(maxWrongPicks / question.attempts);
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
