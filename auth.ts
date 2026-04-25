import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';

import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { prisma } from '@/lib/prisma';

const authConfig = {
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  pages: {
    signIn: '/login',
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
