export type AdminSeed = {
  username: string;
  password: string;
  name: string;
};

export type AdminSeedEnv = {
  PROD_ADMIN_USERNAME?: string | undefined;
  PROD_ADMIN_PASSWORD?: string | undefined;
  PROD_ADMIN_NAME?: string | undefined;
};

const usernamePattern = /^[a-z0-9._-]{3,32}$/;
const minimumPasswordLength = 12;
const defaultName = 'Quản trị viên';
// `new URL().hostname` giữ nguyên dấu ngoặc của địa chỉ IPv6, nên phải so cả '[::1]'.
const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Đọc cấu hình tài khoản admin đầu tiên cho production.
 * Chỉ nhận username an toàn và mật khẩu đủ dài để tránh đẩy mật khẩu demo lên production.
 */
export function adminSeedFromEnv(env: AdminSeedEnv): AdminSeed {
  const username = (env.PROD_ADMIN_USERNAME ?? '').trim();
  const password = env.PROD_ADMIN_PASSWORD ?? '';
  const name = (env.PROD_ADMIN_NAME ?? '').trim() || defaultName;

  if (!username) throw new Error('Thiếu env PROD_ADMIN_USERNAME');
  if (!usernamePattern.test(username)) {
    throw new Error(
      'PROD_ADMIN_USERNAME chỉ dùng chữ thường, số, dấu chấm, gạch dưới, gạch nối (3-32 ký tự)',
    );
  }
  if (!password) throw new Error('Thiếu env PROD_ADMIN_PASSWORD');
  if (password.length < minimumPasswordLength) {
    throw new Error(`PROD_ADMIN_PASSWORD phải dài ít nhất ${minimumPasswordLength} ký tự`);
  }

  return { username, password, name };
}

/**
 * Bootstrap admin chỉ được chạy với database remote của production,
 * không bao giờ chạy trên database local exam_dev/exam_test/exam_e2e.
 */
export function assertRemoteDatabase(connectionString: string): void {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL phải là PostgreSQL URL hợp lệ');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL phải là PostgreSQL URL hợp lệ');
  }
  if (localHosts.has(url.hostname.toLowerCase())) {
    throw new Error('Bootstrap admin không chạy trên database localhost');
  }
}

export type AdminUserRecord = {
  id: string;
  role: string;
  locked: boolean;
  passwordHash: string;
};

/** Phần Prisma client mà bootstrap cần; cho phép test bằng fake client. */
export type AdminUserClient = {
  user: {
    findUnique: (args: { where: { username: string } }) => Promise<AdminUserRecord | null>;
    create: (args: {
      data: {
        username: string;
        name: string;
        passwordHash: string;
        role: 'ADMIN';
        locked: boolean;
      };
      select: { id: true };
    }) => Promise<{ id: string }>;
  };
};

export type AdminBootstrapResult = {
  id: string;
  created: boolean;
  locked: boolean;
};

/**
 * Tạo đúng một tài khoản ADMIN, idempotent và không phá trạng thái đã có:
 * - chưa có thì tạo mới;
 * - đã có và là ADMIN thì không sửa gì (kể cả `locked`, để khoá có chủ đích không bị mở lại);
 * - đã có nhưng không phải ADMIN thì dừng, không tự nâng quyền.
 */
export async function bootstrapAdmin(
  client: AdminUserClient,
  seed: AdminSeed,
  hashPassword: (password: string) => Promise<string>,
): Promise<AdminBootstrapResult> {
  const existing = await client.user.findUnique({ where: { username: seed.username } });

  if (existing) {
    if (existing.role !== 'ADMIN') {
      throw new Error(
        `PROD_ADMIN_USERNAME "${seed.username}" đã tồn tại với role ${existing.role}; không tự nâng quyền, hãy đổi secret hoặc xử lý thủ công`,
      );
    }
    return { id: existing.id, created: false, locked: existing.locked };
  }

  const created = await client.user.create({
    data: {
      username: seed.username,
      name: seed.name,
      passwordHash: await hashPassword(seed.password),
      role: 'ADMIN',
      locked: false,
    },
    select: { id: true },
  });

  return { id: created.id, created: true, locked: false };
}
