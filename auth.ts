/**
 * @fileoverview Auth.js runtime wiring for the app's Google provider, Prisma
 * adapter, and shared sign-in policy callbacks.
 */

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

import { createProfiledAuthAdapter } from '@/lib/auth/adapter';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@/lib/types/auth';

const serverEnv = getServerEnv();

const authPolicyDependencies = {
  findAllowedUserByEmail(email: string) {
    return prisma.allowedUser.findUnique({
      where: { email },
      select: { id: true },
    });
  },
  findAuthUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
  },
  async upsertAllowedUserByEmail(email: string, note: string) {
    await prisma.allowedUser.upsert({
      where: { email },
      create: { email, note },
      update: { note },
    });
  },
  async updateUserRoleByEmail(email: string, role: UserRole) {
    const result = await prisma.user.updateMany({
      where: { email },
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
