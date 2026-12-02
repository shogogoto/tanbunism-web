import { describe, expect, it } from "vitest";
import { matchesSearchText } from "./searchText";

describe("knowledge text search", () => {
  it.each([
    ["科学の{方法}を学ぶ", "科学の方法", true],
    ["`科学`の{方法}を学ぶ", "科学の方法を", true],
    ["科学の方法", "科学の{方法}", true],
    ["{科学{方法}}", "科学方法", true],
    ["{API}仕様", " api仕様 ", true],
    ["plain", "{", false],
    ["x", "(x)", false],
    ["{方法}", "{", true],
    ["なんでも", "", true],
  ])("%s matches %s: %s", (text, query, expected) => {
    expect(matchesSearchText(text, query)).toBe(expected);
  });
});
