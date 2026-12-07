import { deleteSmokeRows, readManifest, removeManifest } from './smoke-lib';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu env ${name}`);
  return value;
}

async function main(): Promise<void> {
  const databaseUrl = requiredEnv('DATABASE_URL');
  const manifest = readManifest();
  if (!manifest) {
    console.log('Không có manifest smoke; bỏ qua.');
    return;
  }
  await deleteSmokeRows(databaseUrl, manifest);
  removeManifest();
  console.log(`Đã xoá dữ liệu smoke ${manifest.smokeTag}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
