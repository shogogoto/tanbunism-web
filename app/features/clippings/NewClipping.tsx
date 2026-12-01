import { useState } from "react";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { MemoExportPanel } from "~/features/reconstruction/MemoExport";
import { ResourceDetailProvider } from "~/features/resource/detail/Context";
import { Button } from "~/shared/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import {
  getResourceDetailResourceResourceIdGet,
  searchResourcePostResourceSearchPost,
} from "~/shared/generated/entry/entry";
import { useDebounce } from "~/shared/hooks/useDebounce";
import { toGraph } from "~/shared/lib/network";
import type { Clipping } from "./api";

export default function NewClipping({
  onSaved,
}: { onSaved: (saved: Clipping) => void }) {
  const { user } = useAuth();
  const [resourceId, setResourceId] = useState("");
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 250);
  const {
    data: resources,
    error: searchError,
    isLoading: searching,
  } = useSWR(
    resourceId ? null : ["clipping-resources", user?.uid, search],
    async () => {
      const response = await searchResourcePostResourceSearchPost({
        q: search,
        paging: { page: 1, size: 20 },
        order_by: ["title"],
        desc: false,
      });
      if (response.status !== 200)
        throw new Error("リソースを検索できませんでした。");
      return response.data;
    },
    { errorRetryCount: 1 },
  );
  const {
    data: resource,
    error,
    isLoading,
  } = useSWR(
    resourceId ? ["clipping-source", user?.uid, resourceId] : null,
    async () => {
      const response = await getResourceDetailResourceResourceIdGet(resourceId);
      if (response.status !== 200)
        throw new Error("リソースを読み込めませんでした。");
      return response.data;
    },
    {
      errorRetryCount: 0,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );
  if (resourceId && resource) {
    const info = resource.resource_info;
    return (
      <ResourceDetailProvider
        graph={toGraph(resource.g)}
        uids={resource.uids}
        terms={resource.terms}
        rootId={info.resource.uid}
        resource_info={info}
      >
        <MemoExportPanel key={resourceId} onSaved={onSaved} />
      </ResourceDetailProvider>
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>新しい切り抜き</DialogTitle>
        <DialogDescription>
          元にするリソースを選んでください。詳細画面へ移動せず作成できます。
        </DialogDescription>
      </DialogHeader>
      {resourceId ? (
        <>
          {isLoading && <output>リソースを読み込み中…</output>}
          {error && <p role="alert">{error.message}</p>}
          <Button variant="outline" onClick={() => setResourceId("")}>
            リソースを選び直す
          </Button>
        </>
      ) : (
        <div className="min-h-0 space-y-3 overflow-y-auto">
          <Input
            aria-label="リソースを検索"
            placeholder="リソース名で検索"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {searching && <output>検索中…</output>}
          {searchError && <p role="alert">リソースを検索できませんでした。</p>}
          <ul className="divide-y rounded-md border">
            {resources?.data?.map(({ resource: item, user: owner }) => (
              <li key={item.uid}>
                <Button
                  variant="ghost"
                  className="h-auto w-full justify-start whitespace-normal p-3 text-left"
                  onClick={() => setResourceId(item.uid)}
                >
                  {item.name}
                  <span className="text-xs text-muted-foreground">
                    @{owner.username ?? owner.uid}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          {resources?.data?.length === 0 && <p>対象のリソースがありません。</p>}
        </div>
      )}
    </>
  );
}
