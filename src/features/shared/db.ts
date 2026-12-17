import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };
let productionPrisma: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
  const cachedPrisma =
    process.env.NODE_ENV === 'production' ? productionPrisma : globalForPrisma.prisma;
  if (cachedPrisma) return cachedPrisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');

  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    }),
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
  if (process.env.NODE_ENV === 'production') {
    productionPrisma = prisma;
  } else {
    globalForPrisma.prisma = prisma;
  }

  return prisma;
}
