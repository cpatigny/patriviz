/**
 * @fileoverview Auth.js runtime wiring for the app's Google provider, Prisma
 * adapter, and shared sign-in policy callbacks.
 */

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

import { createProfiledAuthAdapter } from '@/lib/auth/adapter';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { APP_ROUTES } from '@/lib/constants/routes';
import { prisma } from '@/lib/prisma';

function requireEnv(name: 'AUTH_GOOGLE_ID' | 'AUTH_GOOGLE_SECRET') {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

const authPolicyDependencies = {
  findAllowedUserByEmail(email: string) {
    return prisma.allowedUser.findUnique({
      where: { email },
      select: { id: true },
    });
  },
  updateUserRoleByEmail(email: string, role: string) {
    return prisma.user.updateMany({
      where: { email },
      data: { role },
    });
  },
};

const authConfig = {
  adapter: createProfiledAuthAdapter(prisma),
  trustHost: true,
  pages: {
    signIn: APP_ROUTES.home,
  },
  session: {
    strategy: 'database',
  },
  providers: [
    Google({
      clientId: requireEnv('AUTH_GOOGLE_ID'),
      clientSecret: requireEnv('AUTH_GOOGLE_SECRET'),
    }),
  ],
  callbacks: createAuthCallbacks(authPolicyDependencies),
  events: createAuthEvents(authPolicyDependencies),
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
