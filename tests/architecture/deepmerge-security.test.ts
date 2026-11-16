/** @fileoverview Regression coverage for the vendored deepmerge security fix. */
import merge from 'deepmerge';

describe('deepmerge prototype safety', () => {
  const malicious = JSON.parse('{"__proto__":{"isAdmin":true}}');

  it.each([
    ['null-prototype target', Object.create(null), malicious],
    ['target with own __proto__', malicious, {}],
    ['target and source with own __proto__', malicious, malicious],
  ])('keeps a normal result prototype for %s', (_name, target, source) => {
    const result = merge<object>(target, source);

    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(Reflect.get(result, 'isAdmin')).toBeUndefined();
    expect(Object.hasOwn(result, '__proto__')).toBe(false);
    expect(Reflect.get({}, 'isAdmin')).toBeUndefined();
  });

  it.each([null, undefined, 0, false, ''])(
    'protects nested placeholder %p',
    (session) => {
      const result = merge({ session }, { session: malicious });

      expect(Object.getPrototypeOf(result.session)).toBe(Object.prototype);
      expect(Reflect.get(result.session, 'isAdmin')).toBeUndefined();
    },
  );

  it('protects nested targets and array clones', () => {
    const result = merge({ session: malicious, entries: [malicious] }, {});

    expect(Object.getPrototypeOf(result.session)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(result.entries[0])).toBe(Object.prototype);
  });

  it('preserves recursive merges, symbols and cloning', () => {
    const symbol = Symbol('setting');
    const target = {
      settings: { enabled: true },
      items: [{ id: 1 }],
      [symbol]: 1,
    };
    const result = merge(target, {
      settings: { label: 'test' },
      items: [{ id: 2 }],
      [symbol]: 2,
    });

    expect(result.settings).toEqual({ enabled: true, label: 'test' });
    expect(result.items).toEqual([{ id: 1 }, { id: 2 }]);
    expect(result.items[0]).not.toBe(target.items[0]);
    expect(result[symbol]).toBe(2);
  });

  it('preserves all(), arrayMerge and customMerge used by tooling', () => {
    expect(merge.all([{ a: 1 }, { b: 2 }])).toEqual({ a: 1, b: 2 });
    expect(
      merge(
        { items: [1] },
        { items: [2] },
        { arrayMerge: (_target, source) => source },
      ),
    ).toEqual({ items: [2] });
    expect(
      merge(
        { setting: { a: 1 } },
        { setting: { b: 2 } },
        {
          customMerge: (key) =>
            key === 'setting' ? (_target, source) => source : undefined,
        },
      ),
    ).toEqual({ setting: { b: 2 } });
  });

  it('preserves dates, regular expressions and clone:false references', () => {
    const date = new Date('2026-11-16T00:00:00Z');
    const pattern = /portfolio/u;
    const settings = { enabled: true };
    const result = merge({}, { date, pattern, settings }, { clone: false });

    expect(result.date).toBe(date);
    expect(result.pattern).toBe(pattern);
    expect(result.settings).toBe(settings);
  });

  it('keeps inherited source data out of the result', () => {
    const source = Object.create({ isAdmin: true });
    source.name = 'test';

    expect(merge({}, source)).toEqual({ name: 'test' });
    expect(Reflect.get(merge<object>({}, source), 'isAdmin')).toBeUndefined();
  });
});
