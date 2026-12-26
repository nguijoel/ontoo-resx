import { allowedLocales, detectFilenameLocale } from './locale-settings';

describe('project locale UI policy', () => {
  const locales = ['en', 'fr', 'sw', 'ha', 'en_US', 'pt_BR'].map(code => ({ code }));
  it('preserves unrestricted legacy projects and filters normalized supported codes', () => {
    expect(allowedLocales(locales, null)).toEqual(locales);
    expect(allowedLocales(locales, [])).toEqual(locales);
    expect(allowedLocales(locales, ['EN-us', 'fr']).map(l => l.code)).toEqual(['fr', 'en_US']);
  });
  it('matches complete delimited filename tokens, case and regional separators', () => {
    for (const name of ['en.json', 'messages.en.json', 'en_resources.json', 'resource_en_terms.json', 'resource-en-terms.resx']) {
      expect(detectFilenameLocale(name, locales)?.code).toBe('en');
    }
    for (const name of ['messages.en-US.json', 'resource_EN_us.json']) {
      expect(detectFilenameLocale(name, locales)?.code).toBe('en_US');
    }
  });
  it('does not guess ambiguous, unsupported, substring or unknown regional matches', () => {
    for (const name of ['messages.en.fr.json', 'frontend.json', 'messages.en-GB.json', 'messages.json']) {
      expect(detectFilenameLocale(name, locales)).toBeUndefined();
    }
    expect(detectFilenameLocale('en-US.json', [{ code: 'en' }])).toBeUndefined();
    expect(detectFilenameLocale('en.json', allowedLocales(locales, ['fr']))).toBeUndefined();
    expect(detectFilenameLocale('pt-BR.json', locales)?.code).toBe('pt_BR');
  });
});
