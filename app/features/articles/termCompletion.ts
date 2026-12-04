/** UTF-16 offsets match textarea selectionStart, including emoji before the term. */
export type TermContext = { start: number; end: number; query: string };

export function termContext(
  text: string,
  start: number,
  end = start,
): TermContext | undefined {
  if (start !== end) return;
  const prefix = text.slice(0, start);
  if (
    prefix
      .slice(prefix.lastIndexOf("\n") + 1)
      .trimStart()
      .startsWith("@import")
  )
    return;
  const match = /\{([^{}\n\r`]{0,128})$/.exec(prefix);
  if (!match) return;
  // A nested or escaped brace is not a request for completion.
  const opening = start - match[0].length;
  if (opening > 0 && /[\\{]/.test(text[opening - 1])) return;
  return {
    start: opening,
    end: start + (text[start] === "}" ? 1 : 0),
    query: match[1].trim(),
  };
}

export function insertTerm(text: string, context: TermContext, name: string) {
  const inserted = `{${name}}`;
  return {
    text: text.slice(0, context.start) + inserted + text.slice(context.end),
    cursor: context.start + inserted.length,
  };
}
