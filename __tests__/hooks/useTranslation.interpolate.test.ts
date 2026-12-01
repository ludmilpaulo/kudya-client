/**
 * Mirrors kudya-client/hooks/useTranslation.ts interpolate() — keep in sync.
 * @jest-environment node
 */
function interpolate(
  text: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return text;
  let result = Object.entries(params).reduce(
    (acc, [name, value]) =>
      acc
        .replace(new RegExp(`\\{\\{${name}\\}\\}`, 'g'), String(value))
        .replace(new RegExp(`\\{${name}\\}`, 'g'), String(value)),
    text,
  );
  const count = params.count ?? params['0'];
  if (count !== undefined && /\{0\}/.test(result)) {
    result = result.replace(/\{0\}/g, String(count));
  }
  return result;
}

describe('property listing count interpolation', () => {
  it('fills {count} placeholders from local copy', () => {
    expect(interpolate('{count} anúncios', { count: 3 })).toBe('3 anúncios');
    expect(interpolate('{{count}} listings', { count: 1 })).toBe('1 listings');
  });

  it('fills API-style positional {0} placeholders', () => {
    expect(interpolate('{0} anúncios', { count: 0 })).toBe('0 anúncios');
    expect(interpolate('{0} anúncios', { 0: 2, count: 2 })).toBe('2 anúncios');
  });
});
