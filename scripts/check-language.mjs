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
 * Masks fenced markdown code blocks (closed fences only, including longer
 * fences such as four backticks) and inline code spans, keeping line numbers.
 * An unclosed fence is left untouched so real mojibake is not hidden.
 */
function stripCode(text) {
  const lines = text.split(/\r?\n/);
  const result = [];
  let fence = null;
  let openIndex = -1;
  for (const line of lines) {
    if (!fence) {
      const open = line.match(/^\s*(`{3,}|~{3,})/);
      if (open) {
        fence = { char: open[1][0], len: open[1].length };
        openIndex = result.length;
        result.push('');
        continue;
      }
      result.push(line.replace(/`[^`\r\n]+`/g, ' '));
      continue;
    }
    const close = line.match(/^\s*(`{3,}|~{3,})\s*$/);
    result.push('');
    if (close && close[1][0] === fence.char && close[1].length >= fence.len) {
      fence = null;
      openIndex = -1;
    }
  }
  if (fence) {
    for (let i = openIndex; i < lines.length; i++) result[i] = lines[i];
  }
  return result;
}

/** Tokens that are URLs, paths, query strings or code constructs. */
function isExcludedToken(token) {
  if (/[a-z][a-z0-9+.-]*:\/\//i.test(token)) return true;
  if (/^(?:\.{1,2}\/|\/)/.test(token)) return true;
  if (/^[\w.@-]+(?:\/[\w.@-]+)+\??[\w=&%|.-]*$/.test(token)) return true;
  if (/[?&][\w-]+=/.test(token)) return true;
  // Ternary or TypeScript conditional token such as a?b:c or a?b:c,
  // but not prose where a question-marked word is followed by a colon.
  if (/\?[^:]*:[A-Za-z_$\d]/.test(token)) return true;
  return false;
}

/**
 * Returns each question mark that replaces a letter inside a word (mojibake
 * where a diacritic was dropped), with its line and token. Question marks at
 * the end of a sentence, inside URLs/paths/query strings, inline/fenced code,
 * ternaries or optional chaining are ignored.
 */
export function findDisallowedQuestionMarkIssues(text) {
  const issues = [];
  const lines = stripCode(text);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    for (const match of lines[lineIndex].matchAll(/\S+/g)) {
      const token = match[0];
      if (isExcludedToken(token)) continue;
      for (let i = 0; i < token.length; i++) {
        if (token[i] !== '?') continue;
        let j = i + 1;
        while (j < token.length && token[j] === '?') j++;
        if (j >= token.length || !/\p{L}/u.test(token[j])) continue;
        // A question mark followed by an uppercase letter starts a new sentence.
        if (/\p{Lu}/u.test(token[j])) continue;
        issues.push({ line: lineIndex + 1, token });
      }
    }
  }
  return issues;
}

/** Returns one '?' per finding, kept for callers/tests that only count marks. */
export function findDisallowedQuestionMarks(text) {
  return findDisallowedQuestionMarkIssues(text).map(() => '?');
}

const SKIP_DIRS = new Set([
  '.git',
  '.next',
  'node_modules',
  'coverage',
  'playwright-report',
  'test-results',
  '.superpowers',
  // Local-only Playwright smoke/trace output, ignored by git.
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
    const questionMarkIssues = findDisallowedQuestionMarkIssues(content);
    for (const issue of questionMarkIssues) {
      failures.push(
        `${path.relative(root, file)}:${issue.line}: '?' replaces a letter in "${issue.token}"`,
      );
    }
  }
  if (failures.length > 0) {
    console.error('Disallowed letters or question marks found (Vietnamese and English only):');
    for (const line of failures) console.error(line);
    process.exitCode = 1;
  } else {
    console.log('All tracked text files use Vietnamese and English letters only.');
  }
}
