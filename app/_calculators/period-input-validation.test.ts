import { validatePeriodInput } from './period-input-validation';

const period = {
  startDate: '2026-01-15',
  endDate: '2026-12-15',
  startValue: '10000',
  endValue: '12350',
  flows: [
    {
      id: 'flow',
      date: '2026-04-01',
      amount: '1000',
      kind: 'deposit' as const,
    },
  ],
};

it.each(['', '2026-02-31', 'invalid', '2025-12-31', '2027-01-01'])(
  'blocks a started flow with an invalid or out-of-period date %s',
  (date) => {
    const result = validatePeriodInput({
      ...period,
      flows: [{ ...period.flows[0]!, date }],
    });
    expect(result.parsedInput).toBeNull();
    expect(result.errors.flows.flow?.date).toBeDefined();
  },
);

it('ignores only rows with both optional fields blank', () => {
  const result = validatePeriodInput({
    ...period,
    flows: [{ ...period.flows[0]!, date: ' ', amount: ' ' }],
  });
  expect(result.parsedInput?.flows).toEqual([]);
  expect(result.errors.flows).toEqual({});
});

it('keeps a date-only row actionable instead of treating it as blank', () => {
  const result = validatePeriodInput({
    ...period,
    flows: [{ ...period.flows[0]!, amount: '' }],
  });
  expect(result.parsedInput).toBeNull();
  expect(result.errors.flows.flow?.amount).toMatch(/montant/u);
});

it('keeps invalid rows blocked for arbitrary restored scenario identifiers', () => {
  const result = validatePeriodInput({
    ...period,
    flows: [{ ...period.flows[0]!, id: '__proto__', amount: 'invalid' }],
  });
  expect(result.parsedInput).toBeNull();
  expect(Object.keys(result.errors.flows)).toEqual(['__proto__']);
});

it.each(['startValue', 'endValue'] as const)(
  'rejects invalid %s while allowing zero',
  (field) => {
    expect(
      validatePeriodInput({ ...period, [field]: '-1' }).errors[field],
    ).toMatch(/positif ou nul/u);
    expect(
      validatePeriodInput({ ...period, [field]: 'abc' }).parsedInput,
    ).toBeNull();
    expect(
      validatePeriodInput({ ...period, [field]: '0' }).parsedInput?.[field],
    ).toBe(0);
  },
);

it('explains an inverted period', () => {
  const result = validatePeriodInput({ ...period, endDate: period.startDate });
  expect(result.parsedInput).toBeNull();
  expect(result.errors.endDate).toMatch(/postérieure/u);
});

it('preserves French amounts and dated withdrawals', () => {
  const result = validatePeriodInput({
    ...period,
    flows: [{ ...period.flows[0]!, kind: 'withdrawal', amount: '1 234,50' }],
  });
  expect(result.parsedInput?.flows).toEqual([
    {
      amount: 1234.5,
      kind: 'withdrawal',
      date: new Date('2026-04-01T00:00:00.000Z'),
    },
  ]);
});
