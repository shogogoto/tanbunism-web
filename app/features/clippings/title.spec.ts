import { defaultClippingTitle } from "./title";

it.each([
  [new Date(2026, 11, 2, 0, 1), "new-2026-12-02"],
  [new Date(2027, 0, 1, 23, 59), "new-2027-01-01"],
  [new Date(2028, 1, 29), "new-2028-02-29"],
])("uses the browser's local calendar date for %s", (date, expected) => {
  expect(defaultClippingTitle(date)).toBe(expected);
});
