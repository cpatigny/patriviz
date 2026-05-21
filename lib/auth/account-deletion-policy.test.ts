import { isAccountDeletionConfirmationValid } from './account-deletion-policy';

describe('account deletion policy', () => {
  it('accepts only the exact destructive confirmation text', () => {
    expect(isAccountDeletionConfirmationValid('SUPPRIMER')).toBe(true);
    expect(isAccountDeletionConfirmationValid('supprimer')).toBe(false);
    expect(isAccountDeletionConfirmationValid('SUPPRIMER ')).toBe(true);
  });
});
