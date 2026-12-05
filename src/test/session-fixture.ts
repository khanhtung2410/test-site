import 'server-only';

const cookieName = 'exam_session';
const jar = new Map<string, string>();

export const testAuthSecret = 'phase1-test-secret-with-at-least-32-bytes';

export const sessionCookieJar = {
  setToken(token: string): void {
    jar.set(cookieName, token);
  },
  getToken(): string | undefined {
    return jar.get(cookieName);
  },
  clear(): void {
    jar.clear();
  },
  adapter() {
    return {
      get(name: string): { name: string; value: string } | undefined {
        const value = jar.get(name);
        return value ? { name, value } : undefined;
      },
      set(name: string, value: string, _options?: unknown): void {
        void _options;
        jar.set(name, value);
      },
      delete(name: string): void {
        jar.delete(name);
      },
    };
  },
};

export async function signSessionFor(user: {
  id: string;
  sessionVersion: number;
}): Promise<string> {
  const { createSession } = await import('@/features/auth/session');
  await createSession(user);
  return sessionCookieJar.getToken()!;
}
