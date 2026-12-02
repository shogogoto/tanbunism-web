/** Ignore term-embedding delimiters for matching only; never rewrite stored text. */
export function normalizeSearchText(text: string): string {
  return text.replaceAll(/[{}`]/g, "");
}

export function matchesSearchText(text: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  const haystack = text.toLowerCase();
  const plainNeedle = normalizeSearchText(needle);
  return (
    haystack.includes(needle) ||
    (plainNeedle.length > 0 &&
      normalizeSearchText(haystack).includes(plainNeedle))
  );
}
