const { findLikelyMojibake } = require('./check-mojibake.js');

describe('findLikelyMojibake', () => {
  it('finds common mojibake fragments', () => {
    const mojibakeSample =
      'Acc\\u00C3\\u00A8s refus\\u00C3\\u00A9 : l’adresse n\\u00E2\\u20AC\\u2122est pas autoris\\u00C3\\u00A9e.';

    expect(
      findLikelyMojibake(JSON.parse(`"${mojibakeSample}"`)),
    ).not.toHaveLength(0);
  });

  it('does not flag normal UTF-8 French copy', () => {
    expect(
      findLikelyMojibake('Accès refusé : l’adresse n’est pas autorisée.'),
    ).toEqual([]);
  });
});
