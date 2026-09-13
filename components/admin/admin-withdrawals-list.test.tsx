import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';
import type { AdminWithdrawalSummary } from '@/lib/types/admin-withdrawal';
import { AdminWithdrawalsList } from './admin-withdrawals-list';

const record: AdminWithdrawalSummary = {
  id: 'withdrawal-1',
  userId: 'user-1',
  profileId: 'profile-1',
  name: 'Camille Exemple',
  email: 'camille@example.test',
  subscriptionId: 'sub_123',
  submittedAt: new Date('2026-09-12T19:37:07Z'),
  concludedAt: new Date('2026-09-12T19:34:11Z'),
  deadlineAt: new Date('2026-09-28T21:59:59.999Z'),
  canceledAt: null,
  paymentPlanAt: new Date(),
  status: 'MANUAL_REVIEW',
  errorCode: 'REFUND_FAILED',
  emailStatus: 'failed',
  emailSentAt: null,
  emailLastAttemptAt: null,
  accountExists: true,
  refunds: [
    {
      id: 'refund-1',
      amountCents: 4800,
      currency: 'eur',
      status: 'failed',
      stripeRefundId: 're_123',
    },
  ],
};
describe('admin withdrawals list', () => {
  it('shows treatment, payment and email failures independently with a profile link', () => {
    render(<AdminWithdrawalsList items={[record]} />);
    expect(screen.getByText('Vérification manuelle')).toBeInTheDocument();
    expect(screen.getByText('Échec d’envoi')).toBeInTheDocument();
    expect(screen.getByText(/Le remboursement a échoué/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'camille@example.test' }),
    ).toHaveAttribute('href', '/admin/accounts/user-1');
    expect(screen.getByText(/Prévu :/)).toBeInTheDocument();
    expect(screen.queryByText(/Confirmé :/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /rembourser/i }),
    ).not.toBeInTheDocument();
  });
  it('retains historical identity for deleted accounts without a broken profile link', () => {
    render(
      <AdminWithdrawalsList items={[{ ...record, accountExists: false }]} />,
    );
    expect(
      screen.queryByRole('link', { name: 'camille@example.test' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Compte supprimé')).toBeInTheDocument();
  });
  it('shows an explicit empty state', () => {
    render(<AdminWithdrawalsList items={[]} />);
    expect(
      screen.getByText('Aucune rétractation à afficher.'),
    ).toBeInTheDocument();
  });
  it('keeps technical references in details and avoids repeating a fully confirmed amount', () => {
    const { container } = render(
      <AdminWithdrawalsList
        items={[
          {
            ...record,
            status: 'COMPLETED',
            refunds: [{ ...record.refunds[0]!, status: 'succeeded' }],
          },
        ]}
      />,
    );
    expect(screen.getByText('sub_123').closest('details')).not.toBeNull();
    expect(container.querySelector('details')).not.toHaveAttribute('open');
    expect(screen.queryByText(/Prévu :/)).not.toBeInTheDocument();
    expect(screen.getByText(/Confirmé :/)).toBeInTheDocument();
  });
});
