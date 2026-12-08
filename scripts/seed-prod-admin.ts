import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client';
import { adminSeedFromEnv, assertRemoteDatabase, bootstrapAdmin } from './seed-prod-admin-lib';

// Bootstrap đúng một tài khoản ADMIN cho production để người dùng đăng nhập được
// ngay sau khi deploy. Idempotent: chạy lại không đổi mật khẩu đã có và không mở khoá.
// Không in mật khẩu, không ghi mật khẩu ra file.

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Thiếu env DATABASE_URL');
  process.exit(1);
}

const seed = adminSeedFromEnv({
  PROD_ADMIN_USERNAME: process.env.PROD_ADMIN_USERNAME,
  PROD_ADMIN_PASSWORD: process.env.PROD_ADMIN_PASSWORD,
  PROD_ADMIN_NAME: process.env.PROD_ADMIN_NAME,
});
assertRemoteDatabase(connectionString);

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main(): Promise<void> {
  const result = await bootstrapAdmin(prisma, seed, (password) => hash(password, 12));
  console.log(
    `PROD_ADMIN_READY username=${seed.username} id=${result.id} created=${result.created} locked=${result.locked}`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'Bootstrap admin lỗi');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
