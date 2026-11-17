/** @fileoverview Regression checks for the locally patched picomatch parser. */
const picomatch = require('../vendor/picomatch');
const { createRequire } = require('node:module');

describe('picomatch single-branch extglob safety', () => {
  it('is used by the Sentry Rollup dependency chain', () => {
    const requireFromSentry = createRequire(require.resolve('@sentry/nextjs'));
    const requireFromCommonjs = createRequire(
      requireFromSentry.resolve('@rollup/plugin-commonjs'),
    );

    expect(requireFromCommonjs('picomatch')).toBe(picomatch);
    for (const dependency of ['@rollup/pluginutils', 'fdir']) {
      const requireFromDependency = createRequire(
        requireFromCommonjs.resolve(dependency),
      );
      expect(requireFromDependency('picomatch')).toBe(picomatch);
    }
  });

  it.each(['+(*)', '+(*a)', '*(*a)', '+(a*)', '+(a*b)', '*(*.js)'])(
    'does not compile %s into nested unbounded repetition',
    (pattern) => {
      expect(picomatch.makeRe(pattern).source).not.toMatch(/\)[+*]/);
    },
  );

  it('preserves matching behavior for representative patterns', () => {
    expect(picomatch.isMatch('abc', '+(*)c')).toBe(true);
    expect(picomatch.isMatch('aaa', '+(*a)')).toBe(true);
    expect(picomatch.isMatch('a.a', '+(*a)')).toBe(true);
    expect(picomatch.isMatch('ab', '+(*a)')).toBe(false);
    expect(picomatch.isMatch('axbayb', '+(a*b)')).toBe(true);
    expect(picomatch.isMatch('axbay', '+(a*b)')).toBe(false);
    expect(picomatch.isMatch('foo.js', '*(*.js)')).toBe(true);
    expect(picomatch.isMatch('foo.ts', '*(*.js)')).toBe(false);
    expect(picomatch.isMatch(`${'a'.repeat(64)}b`, '+(*a)')).toBe(false);
  });
});
