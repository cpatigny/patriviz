/**
 * @fileoverview Auth.js runtime wiring for the app's Google provider, Prisma
 * adapter, and shared sign-in policy callbacks.
 */

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

import { createProfiledAuthAdapter } from '@/lib/auth/adapter';
import { recordConsentedNewUserSignup } from '@/lib/analytics/journey-runtime';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { normalizeEmail } from '@/lib/auth/email';
import { getServerEnv } from '@/lib/config/server-env';
import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@/lib/types/auth';

const serverEnv = getServerEnv();

const authPolicyDependencies = {
  recordNewUserSignup: recordConsentedNewUserSignup,
  async hasActiveOwner(excludingEmail: string) {
    const ownerCount = await prisma.user.count({
      where: {
        deletedAt: null,
        email: { not: excludingEmail },
        role: USER_ROLES.owner,
      },
    });

    return ownerCount > 0;
  },
  async isUserBannedByEmail(email: string) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return false;
    }

    const bannedUser = await prisma.user.findFirst({
      select: { id: true },
      where: {
        deletedAt: null,
        email: normalizedEmail,
        status: USER_STATUSES.banned,
      },
    });

    if (!bannedUser) {
      return false;
    }

    const latestBanOperation = await prisma.adminBillingOperation.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { reason: true },
      where: {
        action: 'BAN',
        targetUserId: bannedUser.id,
      },
    });

    return {
      banned: true,
      reason: latestBanOperation?.reason ?? null,
    };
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
  callbacks: createAuthCallbacks(authPolicyDependencies),
  events: createAuthEvents(authPolicyDependencies, authPolicyOptions),
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
