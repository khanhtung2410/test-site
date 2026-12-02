# Copilot instructions

- When verifying a fix, run only the specific failing or affected test file, using a focused selector and quiet reporter when available. For example, use `npx vitest run path/to/file.test.ts` or `npx playwright test path/to/file.spec.ts --project=chromium --reporter=line`. Never run the full test suite unless the user explicitly requests it.
