/** Browser-only download: no generated document is uploaded or stored on the server. */
export function downloadMemo(text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "tanbunism-memo.kn";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
