/**
 * @fileoverview Shared Prisma client singleton for server-side app code.
 */

import 'server-only';

import { PrismaPg } from '@prisma/adapter-pg';

import { getServerEnv } from './config/server-env';
import { PrismaClient } from './generated/prisma/client';

declare global {
  var prisma: PrismaClient | undefined;
}

const adapter = new PrismaPg(getServerEnv().DATABASE_URL);

export const prisma =
  globalThis.prisma ??
  new PrismaClient({
    adapter,
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}
