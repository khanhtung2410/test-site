const allowedDatabaseNames = new Set(['exam_dev', 'exam_test', 'exam_e2e']);
const localHosts = new Set(['localhost', '127.0.0.1']);

export function assertSafeSeedDatabase(connectionString: string): void {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL phải là PostgreSQL URL hợp lệ');
  }

  const databaseName = url.pathname.slice(1);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !localHosts.has(url.hostname.toLowerCase()) ||
    !allowedDatabaseNames.has(databaseName)
  ) {
    throw new Error('Seed chỉ được chạy với database local exam_dev, exam_test hoặc exam_e2e');
  }
}
