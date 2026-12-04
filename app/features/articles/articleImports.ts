import type { ArticleImport, ArticleTermCandidate } from "./api";
import { type TermContext, insertTerm } from "./termCompletion";
const IMPORT_LINE =
  /^[ \t]*@import\s+("(?:[^"\\]|\\.)*")\s+as\s+([A-Z]+)[ \t]*$/gm;

export function alphabeticAlias(index: number): string {
  let number = index + 1;
  let result = "";
  while (number > 0) {
    number--;
    result = String.fromCharCode(65 + (number % 26)) + result;
    number = Math.floor(number / 26);
  }
  return result;
}

const sameResource = (left: string, right: string) =>
  left.replaceAll("-", "").toLowerCase() ===
  right.replaceAll("-", "").toLowerCase();

/** Bind by ID, not title; adding an import never renumbers an existing alias. */
export function completeImportedTerm(
  text: string,
  context: TermContext,
  candidate: ArticleTermCandidate,
  imports: ArticleImport[],
) {
  const declarations = [...text.matchAll(IMPORT_LINE)];
  const occupied = new Set([
    ...imports.map((item) => item.alias),
    ...declarations.map((match) => match[2]),
    ...[...text.matchAll(/\{([A-Z]+)\./g)].map((match) => match[1]),
  ]);
  let binding = imports.find((item) =>
    sameResource(item.resource_id, candidate.resource_id),
  );
  if (!binding) {
    const declared = declarations.find((match) => {
      if (imports.some((item) => item.alias === match[2])) return false;
      try {
        return JSON.parse(match[1]) === candidate.resource_name;
      } catch {
        return false;
      }
    });
    let index = 0;
    while (occupied.has(alphabeticAlias(index))) index++;
    binding = {
      alias: declared?.[2] ?? alphabeticAlias(index),
      resource_id: candidate.resource_id,
      resource_name: candidate.resource_name,
      definitions: [],
    };
  }
  const next = insertTerm(text, context, `${binding.alias}.${candidate.name}`);
  const declared = declarations.some((match) => match[2] === binding.alias);
  const last = [...next.text.matchAll(IMPORT_LINE)].at(-1);
  const insertAt = last ? (last.index ?? 0) + last[0].length : 0;
  const declaration = `@import ${JSON.stringify(binding.resource_name)} as ${binding.alias}`;
  const addition = declared
    ? ""
    : last
      ? `\n${declaration}`
      : `${declaration}\n`;
  const allImports = imports.some((item) => item.alias === binding.alias)
    ? imports
    : [...imports, binding];
  return {
    text: next.text.slice(0, insertAt) + addition + next.text.slice(insertAt),
    cursor: next.cursor + (insertAt <= next.cursor ? addition.length : 0),
    imports: allImports,
  };
}
