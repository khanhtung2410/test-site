import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { role } from '@/constants/roles';
import { attemptStatus, questionType } from '@/constants/statuses';

const schema = readFileSync(resolve(process.cwd(), 'prisma/schema.prisma'), 'utf8');

function enumValues(name: string): string[] {
  const block = schema.match(new RegExp(`enum ${name} \\{([^}]*)\\}`));
  if (!block) throw new Error(`Không thấy enum ${name}`);
  return block[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

describe('schema Prisma khớp constants', () => {
  it('enum Role', () => {
    expect(enumValues('Role')).toEqual(Object.values(role));
  });

  it('enum QuestionType', () => {
    expect(enumValues('QuestionType')).toEqual(Object.values(questionType));
  });

  it('enum AttemptStatus', () => {
    expect(enumValues('AttemptStatus')).toEqual(Object.values(attemptStatus));
  });

  it('khớp 15 model của MVP', () => {
    const found = [...schema.matchAll(/^model (\w+)/gm)].map((match) => match[1]);
    expect(found.sort()).toEqual([
      'Attempt',
      'AttemptAnswer',
      'AttemptOption',
      'AttemptQuestion',
      'Class',
      'ClassMember',
      'Exam',
      'ExamClass',
      'ExamQuestion',
      'LoginAttempt',
      'Question',
      'QuestionOption',
      'QuestionTag',
      'Tag',
      'User',
    ]);
  });
});
