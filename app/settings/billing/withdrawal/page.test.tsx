import { render, screen } from '@testing-library/react';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  getOwnedWithdrawalReceipt,
  getWithdrawalPreview,
} from '@/lib/billing/withdrawal-workflow';
import { findOwnedWithdrawalHistory } from '@/lib/billing/withdrawal-repository';
import Page from './page';
const previousLegacyBillingFlag = process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: jest.fn(),
}));
jest.mock('@/lib/billing/withdrawal-workflow', () => ({
  getOwnedWithdrawalReceipt: jest.fn(),
  getWithdrawalPreview: jest.fn(),
}));
jest.mock('@/lib/billing/withdrawal-repository', () => ({
  findOwnedWithdrawalHistory: jest.fn(),
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
  redirect: () => {
    throw new Error('redirect');
  },
  notFound: () => {
    throw new Error('not-found');
  },
}));
const receipt = {
  id: 'receipt-old',
  status: 'COMPLETED' as const,
  name: 'Alice',
  email: 'alice@example.test',
  submittedAt: new Date(),
  concludedAt: new Date(),
  deadlineAt: new Date(),
  receiptText: 'Private receipt',
  refundAmountCents: 0,
  refundCurrency: null,
  emailStatus: 'sent',
  contractReference: 'sub_old',
};
beforeEach(() => {
  process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
  jest.clearAllMocks();
  jest.mocked(getCurrentProfile).mockResolvedValue({
    userId: 'user',
    email: receipt.email,
    profile: { id: 'profile' },
  } as never);
  jest.mocked(getWithdrawalPreview).mockResolvedValue({
    status: 'expired',
    concludedAt: null,
    deadlineAt: null,
    consentProrata: false,
    contractReference: 'sub_new',
    receipt: null,
  });
  jest.mocked(getOwnedWithdrawalReceipt).mockResolvedValue(receipt);
  jest.mocked(findOwnedWithdrawalHistory).mockResolvedValue({
    items: [
      {
        id: receipt.id,
        subscriptionId: receipt.contractReference,
        submittedAt: receipt.submittedAt,
      },
    ],
    nextCursor: null,
  });
});
afterAll(() => {
  if (previousLegacyBillingFlag === undefined)
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  else process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = previousLegacyBillingFlag;
});
it('closes the withdrawal page before reading billing data in private mode', async () => {
  delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  await expect(Page()).rejects.toThrow('redirect');
  expect(getCurrentProfile).not.toHaveBeenCalled();
  expect(getWithdrawalPreview).not.toHaveBeenCalled();
  expect(findOwnedWithdrawalHistory).not.toHaveBeenCalled();
});
it('keeps the previous receipt discoverable alongside the new contract', async () => {
  render(await Page());
  expect(
    screen.getByRole('link', { name: /Consulter.*sub_old/ }),
  ).toHaveAttribute('href', '/settings/billing/withdrawal?id=receipt-old');
  expect(screen.getByText(/délai.*expiré/)).toBeVisible();
});
it('opens a selected owned receipt without looking up the current Stripe contract', async () => {
  render(await Page({ searchParams: Promise.resolve({ id: receipt.id }) }));
  expect(getOwnedWithdrawalReceipt).toHaveBeenCalledWith(
    { userId: 'user', profileId: 'profile' },
    receipt.id,
  );
  expect(getWithdrawalPreview).not.toHaveBeenCalled();
  expect(screen.getByText('Rétractation enregistrée')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Confirmer la rétractation' }),
  ).toBeNull();
});
it('does not fall back to another receipt when the requested receipt is not owned', async () => {
  jest.mocked(getOwnedWithdrawalReceipt).mockResolvedValue(null);
  await expect(
    Page({ searchParams: Promise.resolve({ id: 'receipt-victim' }) }),
  ).rejects.toThrow('not-found');
});
it.each([{ id: ['receipt-old', 'receipt-other'] }, { after: '../invalid' }])(
  'rejects malformed history parameters',
  async (query) => {
    await expect(
      Page({ searchParams: Promise.resolve(query) }),
    ).rejects.toThrow('not-found');
    expect(getOwnedWithdrawalReceipt).not.toHaveBeenCalled();
  },
);
it('requires authentication before reading history', async () => {
  jest.mocked(getCurrentProfile).mockResolvedValue(null);
  await expect(Page()).rejects.toThrow('redirect');
  expect(findOwnedWithdrawalHistory).not.toHaveBeenCalled();
});
