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

  it('chỉ có 12 model của MVP', () => {
    expect(schema.match(/^model /gm)?.length).toBe(12);
  });
});
