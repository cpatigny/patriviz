const {
  findLikelyMojibake,
  findLikelyMojibakeLocations,
  toAsciiEscapes,
} = require('./check-mojibake.js');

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

  it('reports line, column, and code points for each finding', () => {
    const mojibakeFragment = String.fromCodePoint(0x00c3, 0x00a9);
    const text = `Texte valide\nErreur: op${mojibakeFragment}ration`;

    expect(findLikelyMojibakeLocations(text)).toEqual([
      {
        codePoints: ['U+00C3', 'U+00A9'],
        column: 11,
        line: 2,
        match: mojibakeFragment,
      },
    ]);
  });

  it('formats non-ASCII findings as ASCII escapes', () => {
    expect(toAsciiEscapes(String.fromCodePoint(0x00c3, 0x00a9))).toBe(
      '\\u{00C3}\\u{00A9}',
    );
  });
});
