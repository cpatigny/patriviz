import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';

const authMock = jest.fn<
  () => Promise<{
    user?: { email?: string | null; id?: string | null; name?: string | null };
  } | null>
>();
const redirectMock = jest.fn<(href: string) => never>();
const findAppLegalAcceptanceStatusMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const findCheckoutLegalAcceptanceStatusMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const findBillingSubscriptionByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown>>();
const userFindFirstMock = jest.fn<(args: unknown) => Promise<unknown>>();

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findCheckoutLegalAcceptanceStatus: findCheckoutLegalAcceptanceStatusMock,
  findAppLegalAcceptanceStatus: findAppLegalAcceptanceStatusMock,
}));

jest.mock('@/lib/billing/billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findFirst: userFindFirstMock,
    },
  },
}));

describe('app shell runtime', () => {
  beforeEach(() => {
    authMock.mockReset();
    redirectMock.mockReset();
    findAppLegalAcceptanceStatusMock.mockReset();
    findCheckoutLegalAcceptanceStatusMock.mockReset();
    findBillingSubscriptionByProfileIdMock.mockReset();
    userFindFirstMock.mockReset();
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: false,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
  });

  it('redirects anonymous users away from the protected shell', async () => {
    authMock.mockResolvedValue(null);
    redirectMock.mockImplementation(() => {
      throw new Error('REDIRECT_HOME');
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).rejects.toThrow('REDIRECT_HOME');
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.home);
  });

  it('resolves the authenticated shell user with admin access', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'admin@example.com',
        id: 'admin-user',
        name: 'Admin Owner',
      },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: 'Patriviz Admin',
        id: 'profile-1',
      },
      role: USER_ROLES.admin,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toEqual({
      billingPlan: BILLING_PLANS.free,
      email: 'admin@example.com',
      id: 'admin-user',
      isAdmin: true,
      name: 'Patriviz Admin',
      globalLegalAcceptanceMode: 'update',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: false,
      role: USER_ROLES.admin,
      subscriptionLegalAcceptanceMode: 'initial',
    });
    expect(userFindFirstMock).toHaveBeenCalledWith({
      select: {
        profile: {
          select: {
            displayName: true,
            id: true,
          },
        },
        role: true,
      },
      where: {
        deletedAt: null,
        id: 'admin-user',
        profile: {
          deletedAt: null,
        },
      },
    });
    expect(findAppLegalAcceptanceStatusMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'admin-user',
    });
  });

  it('marks protected shell users as requiring global legal acceptance when missing', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'user@example.com',
        id: 'user-id',
        name: 'Session Name',
      },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: null,
        id: 'profile-1',
      },
      role: USER_ROLES.user,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: false,
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.free,
      globalLegalAcceptanceMode: 'initial',
      name: 'Session Name',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: true,
      requiresSubscriptionLegalAcceptance: false,
    });
  });

  it('marks paid users as requiring subscription legal acceptance when current checkout proof is missing', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'subscriber@example.com',
        id: 'user-id',
        name: 'Subscriber',
      },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: null,
        id: 'profile-1',
      },
      role: USER_ROLES.user,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.pro,
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: true,
      subscriptionLegalAcceptanceMode: 'update',
    });
  });

  it('does not require subscription legal acceptance for free users after subscription terms change', async () => {
    mockAuthenticatedPersistedUser();
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      subscriptionStatus: 'NONE',
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.free,
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: false,
      subscriptionLegalAcceptanceMode: 'update',
    });
  });

  it('does not require subscription legal acceptance for paid users who accepted current subscription terms', async () => {
    mockAuthenticatedPersistedUser();
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.pro,
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: false,
      subscriptionLegalAcceptanceMode: 'update',
    });
  });

  it('uses first-acceptance subscription mode for new paid users without checkout history', async () => {
    mockAuthenticatedPersistedUser();
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: false,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'ESSENTIAL',
      subscriptionStatus: 'ACTIVE',
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.essential,
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: true,
      subscriptionLegalAcceptanceMode: 'initial',
    });
  });

  it('prioritizes global legal updates over subscription legal updates', async () => {
    mockAuthenticatedPersistedUser();
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    findCheckoutLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      billingPlan: BILLING_PLANS.pro,
      globalLegalAcceptanceMode: 'update',
      requiresGlobalLegalAcceptance: true,
      requiresSubscriptionLegalAcceptance: true,
      subscriptionLegalAcceptanceMode: 'update',
    });
  });

  it('redirects non-admin users from admin-only shell surfaces', async () => {
    authMock.mockResolvedValue({
      user: { email: 'owner@example.com', id: 'user-id', name: 'Owner' },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: null,
        id: 'profile-1',
      },
      role: USER_ROLES.user,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
    redirectMock.mockImplementation(() => {
      throw new Error('REDIRECT_DASHBOARD');
    });

    const { requireAuthenticatedAdminAppUser } =
      await import('./app-shell-runtime');

    await expect(requireAuthenticatedAdminAppUser()).rejects.toThrow(
      'REDIRECT_DASHBOARD',
    );
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.dashboard);
  });
});

function mockAuthenticatedPersistedUser() {
  authMock.mockResolvedValue({
    user: {
      email: 'user@example.com',
      id: 'user-id',
      name: 'Session Name',
    },
  });
  userFindFirstMock.mockResolvedValue({
    profile: {
      displayName: null,
      id: 'profile-1',
    },
    role: USER_ROLES.user,
  });
}
