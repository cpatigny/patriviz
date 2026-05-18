/**
 * @fileoverview Runtime database readiness probe for health checks.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';

/**
 * Runs the minimal database query used by readiness checks.
 *
 * @returns Resolves when the database accepts a simple query.
 */
export async function checkDatabaseReadiness(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
