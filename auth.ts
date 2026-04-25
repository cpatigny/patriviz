/**
 * @fileoverview Auth.js runtime wiring for the app's Google provider, Prisma
 * adapter, and shared sign-in policy callbacks.
 */

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';

import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { APP_ROUTES } from '@/lib/constants/routes';
import { prisma } from '@/lib/prisma';

const authConfig = {
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  pages: {
    signIn: APP_ROUTES.login,
  },
  session: {
    strategy: 'database',
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  callbacks: createAuthCallbacks(prisma),
  events: createAuthEvents(prisma),
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
