import { readFile } from 'node:fs/promises';

const persistedTaxEstimateFieldPattern =
  /\b(?:estimatedTax|afterTaxValue|afterTaxGain|taxableGain|grossValueAfterTax|netTaxValue)\b/i;

describe('tax persistence architecture', () => {
  it('does not persist calculated portfolio tax estimate amounts in Prisma', async () => {
    const schema = await readFile('prisma/schema.prisma', 'utf8');

    expect(schema).not.toMatch(persistedTaxEstimateFieldPattern);
  });
});
