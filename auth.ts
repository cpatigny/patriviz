/**
 * @fileoverview Auth.js runtime wiring for the app's Google provider, Prisma
 * adapter, and shared sign-in policy callbacks.
 */

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

import { createProfiledAuthAdapter } from '@/lib/auth/adapter';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { normalizeEmail } from '@/lib/auth/email';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@/lib/types/auth';

const serverEnv = getServerEnv();

const authPolicyDependencies = {
  async findAllowedUserByEmail(email: string) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return null;
    }

    return prisma.allowedUser.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
  },
  async findAuthUserByEmail(email: string) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return null;
    }

    return prisma.user.findFirst({
      where: {
        deletedAt: null,
        email: normalizedEmail,
      },
      select: { id: true },
    });
  },
  async upsertAllowedUserByEmail(email: string, note: string) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return;
    }

    await prisma.allowedUser.upsert({
      where: { email: normalizedEmail },
      create: { email: normalizedEmail, note },
      update: { note },
    });
  },
  async updateUserRoleByEmail(email: string, role: UserRole) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return 0;
    }

    const result = await prisma.user.updateMany({
      where: { deletedAt: null, email: normalizedEmail },
      data: { role },
    });

    return result.count;
  },
};
const authPolicyOptions = serverEnv.ADMIN_EMAIL
  ? { adminEmail: serverEnv.ADMIN_EMAIL }
  : {};

const authConfig = {
  adapter: createProfiledAuthAdapter(prisma),
  secret: serverEnv.AUTH_SECRET,
  trustHost: true,
  pages: {
    error: APP_ROUTES.authError,
    signIn: APP_ROUTES.home,
  },
  session: {
    strategy: 'database',
  },
  providers: [
    Google({
      clientId: serverEnv.AUTH_GOOGLE_ID,
      clientSecret: serverEnv.AUTH_GOOGLE_SECRET,
    }),
  ],
  callbacks: createAuthCallbacks(authPolicyDependencies, authPolicyOptions),
  events: createAuthEvents(authPolicyDependencies, authPolicyOptions),
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
