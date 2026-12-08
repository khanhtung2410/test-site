import { describe, expect, it } from 'vitest';
import {
  adminSeedFromEnv,
  assertRemoteDatabase,
  bootstrapAdmin,
  type AdminUserRecord,
} from './seed-prod-admin-lib';

const validEnv = {
  PROD_ADMIN_USERNAME: 'admin',
  PROD_ADMIN_PASSWORD: 'MotMatKhauDuDai123',
  PROD_ADMIN_NAME: 'Quản trị viên',
};

describe('adminSeedFromEnv', () => {
  it('đọc được username, password và name', () => {
    expect(adminSeedFromEnv(validEnv)).toEqual({
      username: 'admin',
      password: 'MotMatKhauDuDai123',
      name: 'Quản trị viên',
    });
  });

  it('mặc định name khi không truyền', () => {
    const { name } = adminSeedFromEnv({ ...validEnv, PROD_ADMIN_NAME: undefined });
    expect(name).toBe('Quản trị viên');
  });

  it('báo lỗi khi thiếu username', () => {
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: undefined })).toThrow(
      /PROD_ADMIN_USERNAME/,
    );
  });

  it('báo lỗi khi thiếu password', () => {
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_PASSWORD: '' })).toThrow(
      /PROD_ADMIN_PASSWORD/,
    );
  });

  it('từ chối username có ký tự lạ', () => {
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'admin root' })).toThrow(
      /username/i,
    );
  });

  it('từ chối username có chữ hoa thay vì tự hạ chữ thường', () => {
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'Admin' })).toThrow(
      /chữ thường/,
    );
  });

  it('chấp nhận username dài đúng 3 và 32 ký tự, từ chối 2 và 33', () => {
    expect(adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'abc' }).username).toBe('abc');
    expect(adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'a'.repeat(32) }).username).toBe(
      'a'.repeat(32),
    );
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'ab' })).toThrow(/3-32/);
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_USERNAME: 'a'.repeat(33) })).toThrow(
      /3-32/,
    );
  });

  it('từ chối mật khẩu ngắn hơn 12 ký tự', () => {
    expect(() => adminSeedFromEnv({ ...validEnv, PROD_ADMIN_PASSWORD: 'Demo@12345' })).toThrow(
      /12/,
    );
  });
});

describe('assertRemoteDatabase', () => {
  it('chấp nhận database remote', () => {
    expect(() =>
      assertRemoteDatabase('postgresql://user:pass@db.example.com:5432/exam?sslmode=require'),
    ).not.toThrow();
  });

  it('từ chối localhost', () => {
    expect(() =>
      assertRemoteDatabase('postgresql://postgres:postgres@localhost:5432/exam_dev'),
    ).toThrow(/localhost/i);
  });

  it('từ chối 127.0.0.1', () => {
    expect(() =>
      assertRemoteDatabase('postgresql://postgres:postgres@127.0.0.1:5432/exam_dev'),
    ).toThrow(/localhost/i);
  });

  it('từ chối IPv6 loopback [::1]', () => {
    expect(() =>
      assertRemoteDatabase('postgresql://postgres:postgres@[::1]:5432/exam_dev'),
    ).toThrow(/localhost/i);
  });

  it('từ chối URL không phải PostgreSQL', () => {
    expect(() => assertRemoteDatabase('mysql://user:pass@db.example.com:3306/exam')).toThrow(
      /PostgreSQL/,
    );
  });
});

describe('bootstrapAdmin', () => {
  const seed = {
    username: 'admin',
    password: 'MotMatKhauDuDai123',
    name: 'Quản trị viên',
  };

  function fakeClient(existing: AdminUserRecord | null) {
    const calls = { create: 0, update: 0, findUnique: 0 };
    return {
      calls,
      user: {
        findUnique: async () => {
          calls.findUnique += 1;
          return existing;
        },
        create: async (args: { data: { passwordHash: string } }) => {
          calls.create += 1;
          return { id: 'new-id', passwordHash: args.data.passwordHash };
        },
        update: async () => {
          calls.update += 1;
          return {};
        },
      },
    };
  }

  const hashPassword = async (password: string) => `hashed:${password}`;

  it('tạo tài khoản khi chưa có và trả created=true', async () => {
    const client = fakeClient(null);
    const result = await bootstrapAdmin(client, seed, hashPassword);
    expect(result).toEqual({ id: 'new-id', created: true, locked: false });
    expect(client.calls.create).toBe(1);
    expect(client.calls.update).toBe(0);
  });

  it('giữ nguyên passwordHash và không sửa gì khi tài khoản đã là ADMIN', async () => {
    const existing: AdminUserRecord = {
      id: 'existing-id',
      role: 'ADMIN',
      locked: false,
      passwordHash: 'hashed:mat-khau-cu',
    };
    const client = fakeClient(existing);
    const result = await bootstrapAdmin(client, seed, hashPassword);
    expect(result).toEqual({ id: 'existing-id', created: false, locked: false });
    expect(existing.passwordHash).toBe('hashed:mat-khau-cu');
    expect(client.calls.create).toBe(0);
    expect(client.calls.update).toBe(0);
  });

  it('không mở khoá tài khoản ADMIN đang bị khoá', async () => {
    const client = fakeClient({
      id: 'locked-id',
      role: 'ADMIN',
      locked: true,
      passwordHash: 'hashed:mat-khau-cu',
    });
    const result = await bootstrapAdmin(client, seed, hashPassword);
    expect(result).toEqual({ id: 'locked-id', created: false, locked: true });
    expect(client.calls.update).toBe(0);
  });

  it('dừng thay vì nâng quyền khi username đã thuộc tài khoản không phải ADMIN', async () => {
    const client = fakeClient({
      id: 'student-id',
      role: 'STUDENT',
      locked: false,
      passwordHash: 'hashed:mat-khau-cu',
    });
    await expect(bootstrapAdmin(client, seed, hashPassword)).rejects.toThrow(/STUDENT/);
    expect(client.calls.create).toBe(0);
    expect(client.calls.update).toBe(0);
  });

  it('không bao giờ in mật khẩu ra output', async () => {
    const client = fakeClient(null);
    const original = console.log;
    const printed: string[] = [];
    console.log = (...args: unknown[]) => {
      printed.push(args.map(String).join(' '));
    };
    try {
      const result = await bootstrapAdmin(client, seed, hashPassword);
      console.log(
        `PROD_ADMIN_READY username=${seed.username} id=${result.id} created=${result.created}`,
      );
    } finally {
      console.log = original;
    }
    expect(printed.join('\n')).not.toContain(seed.password);
  });
});
