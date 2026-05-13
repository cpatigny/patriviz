import {
  allocateCapitalLossCarryforward,
  allocateCapitalLossCarryforwards,
  getUsableCapitalLossCarryforwardBuckets,
  getUsableCapitalLossCarryforwardCents,
  isCapitalLossCarryforwardExpired,
} from './portfolio-tax-carryforwards';

describe('portfolio tax carryforwards', () => {
  it('keeps a carryforward usable through the tenth year after the loss year', () => {
    expect(
      isCapitalLossCarryforwardExpired({
        estimatedAt: new Date('2035-12-31T00:00:00.000Z'),
        taxYear: 2025,
      }),
    ).toBe(false);
  });

  it('expires a carryforward after the tenth year after the loss year', () => {
    expect(
      isCapitalLossCarryforwardExpired({
        estimatedAt: new Date('2036-01-01T00:00:00.000Z'),
        taxYear: 2025,
      }),
    ).toBe(true);
  });

  it('treats missing tax year as not expired so validation can enforce pairing', () => {
    expect(
      isCapitalLossCarryforwardExpired({
        estimatedAt: new Date('2036-01-01T00:00:00.000Z'),
        taxYear: null,
      }),
    ).toBe(false);
  });

  it('returns zero for expired or non-positive carryforward amounts', () => {
    expect(
      getUsableCapitalLossCarryforwardCents(
        {
          capitalLossCarryforwardCents: 30_000,
          capitalLossCarryforwardTaxYear: 2015,
        },
        new Date('2026-01-01T00:00:00.000Z'),
      ),
    ).toBe(0);
    expect(
      getUsableCapitalLossCarryforwardCents(
        {
          capitalLossCarryforwardCents: -100,
          capitalLossCarryforwardTaxYear: 2025,
        },
        new Date('2026-01-01T00:00:00.000Z'),
      ),
    ).toBe(0);
  });

  it('allocates only the needed amount against a taxable gain', () => {
    expect(
      allocateCapitalLossCarryforward({
        availableCents: 50_000,
        taxableGainCents: 20_000,
      }),
    ).toEqual({
      allocatedCents: 20_000,
      remainingCents: 30_000,
      taxableGainAfterCarryforwardCents: 0,
    });
  });

  it('keeps the remaining taxable gain when carryforward is smaller than gain', () => {
    expect(
      allocateCapitalLossCarryforward({
        availableCents: 12_345,
        taxableGainCents: 50_000,
      }),
    ).toEqual({
      allocatedCents: 12_345,
      remainingCents: 0,
      taxableGainAfterCarryforwardCents: 37_655,
    });
  });

  it('does not allocate against zero or negative gains', () => {
    expect(
      allocateCapitalLossCarryforward({
        availableCents: 12_345,
        taxableGainCents: 0,
      }),
    ).toEqual({
      allocatedCents: 0,
      remainingCents: 12_345,
      taxableGainAfterCarryforwardCents: 0,
    });
    expect(
      allocateCapitalLossCarryforward({
        availableCents: 12_345,
        taxableGainCents: -10_000,
      }),
    ).toEqual({
      allocatedCents: 0,
      remainingCents: 12_345,
      taxableGainAfterCarryforwardCents: 0,
    });
  });

  it('filters expired and non-positive yearly buckets', () => {
    expect(
      getUsableCapitalLossCarryforwardBuckets(
        [
          { amountCents: 30_000, taxYear: 2015 },
          { amountCents: 0, taxYear: 2024 },
          { amountCents: -10_000, taxYear: 2024 },
          { amountCents: 20_000, taxYear: 2025 },
          { amountCents: 10_000, taxYear: 2024 },
        ],
        new Date('2026-01-01T00:00:00.000Z'),
      ),
    ).toEqual([
      { amountCents: 10_000, taxYear: 2024 },
      { amountCents: 20_000, taxYear: 2025 },
    ]);
  });

  it('allocates yearly buckets in tax-year order', () => {
    expect(
      allocateCapitalLossCarryforwards({
        buckets: [
          { amountCents: 20_000, taxYear: 2025 },
          { amountCents: 30_000, taxYear: 2024 },
          { amountCents: 40_000, taxYear: 2026 },
        ],
        taxableGainCents: 60_000,
      }),
    ).toEqual({
      allocatedCents: 60_000,
      allocations: [
        { allocatedCents: 30_000, remainingCents: 0, taxYear: 2024 },
        { allocatedCents: 20_000, remainingCents: 0, taxYear: 2025 },
        { allocatedCents: 10_000, remainingCents: 30_000, taxYear: 2026 },
      ],
      remainingBuckets: [{ amountCents: 30_000, taxYear: 2026 }],
      taxableGainAfterCarryforwardCents: 0,
    });
  });

  it('keeps null-year buckets after dated buckets for legacy compatibility', () => {
    expect(
      allocateCapitalLossCarryforwards({
        buckets: [
          { amountCents: 10_000, taxYear: null },
          { amountCents: 20_000, taxYear: 2025 },
        ],
        taxableGainCents: 25_000,
      }),
    ).toEqual({
      allocatedCents: 25_000,
      allocations: [
        { allocatedCents: 20_000, remainingCents: 0, taxYear: 2025 },
        { allocatedCents: 5_000, remainingCents: 5_000, taxYear: null },
      ],
      remainingBuckets: [{ amountCents: 5_000, taxYear: null }],
      taxableGainAfterCarryforwardCents: 0,
    });
  });
});
