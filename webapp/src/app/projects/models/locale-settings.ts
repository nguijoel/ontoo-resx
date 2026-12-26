/** Shared UI policy; API enforcement is intentionally separate. */
export function allowedLocales<T extends { code: string }>(locales: T[], supported?: string[] | null): T[] {
  if (!supported?.length) return locales || [];
  const codes = new Set(supported.map(normalizeLocale));
  return (locales || []).filter(locale => codes.has(normalizeLocale(locale.code)));
}

export function normalizeLocale(code: string): string {
  return code.toLowerCase().replace(/_/g, '-');
}

/** Match complete filename tokens, preferring a regional match over its language prefix. */
export function detectFilenameLocale<T extends { code: string }>(filename: string, locales: T[]): T | undefined {
  const stem = filename.replace(/\.[a-z0-9]+$/i, '').toLowerCase();
  const tokens = stem.split(/[._-]+/).filter(Boolean);
  const languages = new Set(locales.filter(locale => !/[-_]/.test(locale.code)).map(locale => normalizeLocale(locale.code)));
  const candidates: { locale: T; start: number; end: number }[] = [];
  for (const locale of locales) {
    const parts = normalizeLocale(locale.code).split('-');
    for (let start = 0; start <= tokens.length - parts.length; start++) {
      if (!parts.every((part, offset) => tokens[start + offset] === part)) continue;
      // A regional filename must not silently fall back to its base language.
      if (parts.length === 1 && /^[a-z]{2}$|^\d{3}$/.test(tokens[start + 1] || '') && !languages.has(tokens[start + 1])) continue;
      candidates.push({ locale, start, end: start + parts.length });
    }
  }
  const specific = candidates.filter(a => !candidates.some(b => b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start));
  const matches = [...new Map(specific.map(match => [normalizeLocale(match.locale.code), match.locale])).values()];
  return matches.length === 1 ? matches[0] : undefined;
}
