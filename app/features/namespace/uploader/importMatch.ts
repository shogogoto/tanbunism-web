import { blake2b } from "@noble/hashes/blake2.js";
import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";
import { fileWithoutTopDirectory } from "./utils";

export type ImportMatch = {
  index: number;
  status: "unchanged" | "changed" | "new" | "unknown";
  resource_id: string | null;
};

/** Same UTF-8 BLAKE2b digest and 63-bit mask as resource_text_hash. */
export function resourceTextHash(text: string): string {
  const digest = blake2b(new TextEncoder().encode(text), { dkLen: 8 });
  let value = 0n;
  for (const byte of digest) value = (value << 8n) | BigInt(byte);
  return (value & ((1n << 63n) - 1n)).toString();
}

export async function fileMetadata(file: File, index: number) {
  const text = await file.text();
  const title = text
    .split(/\r?\n/)
    .find((line) => line.trim().startsWith("#"))
    ?.trim();
  return {
    index,
    title: title && title.length <= 2000 ? title : null,
    txt_hash: resourceTextHash(text),
    path: fileWithoutTopDirectory(file).name.split("/"),
    heading_count: [...text.matchAll(/^[ \t]*#{2,6}(?:\s|$)/gm)].length,
    size: new TextEncoder().encode(text).length,
  };
}

export async function matchImportFiles(files: File[], signal: AbortSignal) {
  const metadata = [];
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    metadata.push(await fileMetadata(file, index));
  }
  // Duplicate titles can overwrite one another during sequential import.
  const titles = new Map<string, number>();
  for (const item of metadata) {
    if (item.title) titles.set(item.title, (titles.get(item.title) ?? 0) + 1);
  }
  const matches: Record<number, ImportMatch> = {};
  for (let offset = 0; offset < metadata.length; offset += 500) {
    signal.throwIfAborted();
    const batch = metadata.slice(offset, offset + 500).map((item) => ({
      ...item,
      title: item.title && titles.get(item.title) === 1 ? item.title : null,
    }));
    const response = await requestJson<unknown>(
      `${API_BASE_URL}/resource-text/match`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: batch }),
        signal,
        cache: "no-store",
      },
      { errorMessage: "事前照合に失敗しました。" },
    );
    if (!Array.isArray(response)) throw new Error("Invalid match response");
    const seen = new Set<number>();
    for (const item of response) {
      if (
        !item ||
        !batch.some((file) => file.index === item.index) ||
        seen.has(item.index) ||
        !["unchanged", "changed", "new", "unknown"].includes(item.status) ||
        (item.status === "unchanged" &&
          !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(item.resource_id ?? ""))
      ) {
        throw new Error("Invalid match response");
      }
      seen.add(item.index);
      matches[item.index] = item;
    }
  }
  return matches;
}
