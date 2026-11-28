import { getDemoAccountDetailData } from './demo-account-detail-data';

describe('fictional account detail data', () => {
  it('keeps the account chart, valuations and position values consistent', () => {
    const detail = getDemoAccountDetailData('demo-pea');
    expect(detail).toBeDefined();
    expect(detail!.timeline[0]?.totalValue).toBe('79850.00');
    expect(detail!.cashBalance).toBe('10000.00');
    expect(detail!.positions).toHaveLength(2);
    expect(detail!.valuationSnapshots).toHaveLength(6);
    expect(detail!.transactions[0]?.description).toBe('Achat ETF MSCI World');
    expect(
      detail!.positions.every((position) => position.id.startsWith('demo-')),
    ).toBe(true);
  });

  it('never falls through to a private account identifier', () => {
    expect(getDemoAccountDetailData('real-account-id')).toBeUndefined();
  });
});
