/** Hide directives, but preserve Markdown examples inside fenced or indented code. */
export function articleBody(text: string): string {
  let fence: { marker: string; length: number } | undefined;
  return text
    .split(/\r?\n/)
    .filter((line) => {
      const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        if (
          delimiter &&
          delimiter[1][0] === fence.marker &&
          delimiter[1].length >= fence.length &&
          !delimiter[2].trim()
        )
          fence = undefined;
        return true;
      }
      if (delimiter) {
        fence = { marker: delimiter[1][0], length: delimiter[1].length };
        return true;
      }
      const directive =
        /^ {0,3}@import\s+("(?:[^"\\]|\\.)*")\s+as\s+[A-Z]{1,8}\s*$/.exec(line);
      if (!directive) return true;
      try {
        JSON.parse(directive[1]);
        return false;
      } catch {
        return true;
      }
    })
    .join("\n");
}
