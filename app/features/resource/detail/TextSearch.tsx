import { useState } from "react";
import { HashLink } from "~/shared/components/HashLink";
import { Input } from "~/shared/components/ui/input";
import { matchesSearchText } from "~/shared/lib/searchText";
import { useResourceDetail } from "./Context";

export default function ResourceTextSearch() {
  const { rootId, uids, terms, metadataSentenceIds } = useResourceDetail();
  const [query, setQuery] = useState("");
  const results = query.trim()
    ? Object.entries(uids).flatMap(([id, value]) => {
        if (
          id === rootId ||
          metadataSentenceIds?.has(id) ||
          typeof value !== "string"
        )
          return [];
        const name = [...(terms[id]?.names ?? []), terms[id]?.alias]
          .filter(Boolean)
          .join(", ");
        const text = name ? `${name}: ${value}` : value;
        return matchesSearchText(text, query) ? [{ id, text }] : [];
      })
    : [];
  return (
    <section className="my-4 space-y-2 not-prose" aria-label="リソース内検索">
      <Input
        type="search"
        aria-label="リソース内を検索"
        placeholder="このリソースの用語・本文を検索"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {query.trim() && (
        <>
          <output className="block text-sm text-muted-foreground">
            {results.length}件の一致
          </output>
          <ul className="max-h-60 overflow-y-auto divide-y rounded-md border">
            {results.map(({ id, text }) => (
              <li key={id}>
                <HashLink
                  to={`/resource/${rootId}#${id}`}
                  className="block break-words px-3 py-2 text-sm hover:bg-muted"
                >
                  {text}
                </HashLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
