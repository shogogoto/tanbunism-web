import type { ArticleImport, ArticleTermCandidate } from "./api";
import { alphabeticAlias, completeImportedTerm } from "./articleImports";
import { termContext } from "./termCompletion";

const candidate: ArticleTermCandidate = {
  name: "概念",
  sentence_id: "term",
  definition: "定義",
  resource_id: "resource-one",
  resource_name: '本の"名前"',
};
const complete = (
  text: string,
  imports: ArticleImport[] = [],
  item = candidate,
) => {
  const context = termContext(text, text.length);
  if (!context) throw new Error("Missing context");
  return completeImportedTerm(text, context, item, imports);
};

it("allocates A through Z, AA, AB without renumbering previous imports", () => {
  expect([0, 25, 26, 27, 51, 52].map(alphabeticAlias)).toEqual([
    "A",
    "Z",
    "AA",
    "AB",
    "AZ",
    "BA",
  ]);
  const first = complete("主題: {概");
  expect(first.text).toBe('@import "本の\\"名前\\"" as A\n主題: {A.概念}');
  expect(first.cursor).toBe(first.text.length);
  const again = complete(`${first.text}\n次: {概`, first.imports);
  expect(again.text.match(/@import/g)).toHaveLength(1);
  expect(again.text).toContain("次: {A.概念}");
  const second = complete(`${again.text}\n比較: {概`, again.imports, {
    ...candidate,
    resource_id: "resource-two",
    resource_name: "別の本",
  });
  expect(second.text).toContain('@import "別の本" as B');
  expect(second.text).toContain("比較: {B.概念}");
  expect(second.imports.map((item) => item.alias)).toEqual(["A", "B"]);
  expect(second.text.indexOf("as A")).toBeLessThan(second.text.indexOf("as B"));
});

it("reserves aliases in manually written declarations and keeps ID bindings across title changes", () => {
  const next = complete('@import "別の本" as A\n{概');
  expect(next.text).toContain("{B.概念}");
  const changed = complete(`${next.text}\n{概`, next.imports, {
    ...candidate,
    resource_name: "改名した本",
  });
  expect(changed.imports).toHaveLength(1);
  expect(changed.text.match(/@import/g)).toHaveLength(2);
  expect(changed.text).toContain("{B.概念}");
});
