import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ASCII = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const VIETNAMESE_LOWER = 'àáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩị' + 'òóỏõọồốổỗộờởớỡợùúủũụừứửữựỳýỷỹỵăâđêôơư';
const VIETNAMESE_UPPER = VIETNAMESE_LOWER.toUpperCase().replaceAll('Đ', 'Đ');

export const ALLOWED_LETTERS = new Set((ASCII + VIETNAMESE_LOWER + VIETNAMESE_UPPER).split(''));

/** Returns each letter outside the Vietnamese/English alphabet, in first-seen order. */
export function findDisallowedLetters(text) {
  const found = new Set();
  for (const match of text.matchAll(/\p{L}/gu)) {
    const letter = match[0];
    if (!ALLOWED_LETTERS.has(letter)) found.add(letter);
  }
  return [...found];
}

/**
 * Returns each question mark that replaces a letter inside a word
 * (mojibake where a diacritic was dropped), ignoring question marks inside
 * URL/query tokens, code tokens and fenced code blocks (URLs contain '/',
 * ternaries contain ':', query strings look like key=value, and fenced blocks
 * keep quoted prompts/code verbatim).
 * Sentence-ending question marks are not followed by a letter, and spaced
 * nullish/optional-chaining operators are not part of a word.
 */
export function findDisallowedQuestionMarks(text) {
  const withoutFences = text.replace(/```[\s\S]*?```/g, ' ').replace(/~~~[\s\S]*?~~~/g, ' ');
  const found = [];
  for (const match of withoutFences.matchAll(/\S+/g)) {
    const token = match[0];
    if (token.includes('/') || token.includes(':') || /\?[\w-]+=/.test(token)) continue;
    for (let i = 0; i < token.length; i++) {
      if (token[i] !== '?') continue;
      let j = i + 1;
      while (j < token.length && token[j] === '?') j++;
      if (j < token.length && /[\p{L}]/u.test(token[j])) found.push('?');
    }
  }
  return found;
}

const SKIP_DIRS = new Set([
  '.git',
  '.next',
  'node_modules',
  'coverage',
  'playwright-report',
  'test-results',
  '.superpowers',
  '.smoke',
  // Local-only Figma plugin, ignored by git and not part of the repo.
  'figma-plugin',
]);
const SCAN_EXTENSIONS = /\.(md|ts|tsx|mjs|js|json|css|html|yml|yaml)$/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (SKIP_DIRS.has(entry)) continue;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (SCAN_EXTENSIONS.test(entry)) out.push(full);
  }
  return out;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const root = process.cwd();
  const failures = [];
  for (const file of walk(root)) {
    const content = readFileSync(file, 'utf8');
    const disallowed = findDisallowedLetters(content);
    if (disallowed.length > 0) {
      failures.push(`${path.relative(root, file)}: ${disallowed.join(' ')}`);
    }
    const questionMarks = findDisallowedQuestionMarks(content);
    if (questionMarks.length > 0) {
      failures.push(`${path.relative(root, file)}: ${questionMarks.length} '?' between letters`);
    }
  }
  if (failures.length > 0) {
    console.error('Disallowed letters found (Vietnamese and English only):');
    for (const line of failures) console.error(line);
    process.exitCode = 1;
  } else {
    console.log('All tracked text files use Vietnamese and English letters only.');
  }
}
