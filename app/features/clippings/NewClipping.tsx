import { useState } from "react";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { MemoExportPanel } from "~/features/reconstruction/MemoExport";
import { Button } from "~/shared/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import { searchResourcePostResourceSearchPost } from "~/shared/generated/entry/entry";
import { useDebounce } from "~/shared/hooks/useDebounce";
import ClippingSource from "./ClippingSource";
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
  if (resourceId)
    return (
      <ClippingSource resourceId={resourceId}>
        <MemoExportPanel key={resourceId} onSaved={onSaved} />
      </ClippingSource>
    );
  return (
    <>
      <DialogHeader>
        <DialogTitle>新しい切り抜き</DialogTitle>
        <DialogDescription>
          元にするリソースを選んでください。詳細画面へ移動せず作成できます。
        </DialogDescription>
      </DialogHeader>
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
    </>
  );
}
