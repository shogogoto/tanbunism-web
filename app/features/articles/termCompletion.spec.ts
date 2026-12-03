import { insertTerm, termContext } from "./termCompletion";

it("only finds an unfinished brace on the current line", () => {
  expect(termContext("普通の文章", 5)).toBeUndefined();
  expect(termContext("{概念}", 4)).toBeUndefined();
  expect(termContext("{概念\n文章", 6)).toBeUndefined();
  expect(termContext("\\{概念", 4)).toBeUndefined();
  expect(termContext("{概念", 3, 1)).toBeUndefined();
  expect(termContext("本文 {概", 5)).toEqual({ start: 3, end: 5, query: "概" });
});

it("preserves following text, existing closing braces and UTF-16 offsets", () => {
  const text = "📚 {概}を考える";
  const context = termContext(text, 5);
  expect(context).toEqual({ start: 3, end: 6, query: "概" });
  if (!context) throw new Error("Expected completion context");
  expect(insertTerm(text, context, "概念")).toEqual({
    text: "📚 {概念}を考える",
    cursor: 7,
  });
});
