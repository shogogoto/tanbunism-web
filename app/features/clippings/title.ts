/** A management label, independent of the source resource and exported headings. */
export function defaultClippingTitle(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `new-${year}-${month}-${day}`;
}
