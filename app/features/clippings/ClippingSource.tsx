import type { ReactNode } from "react";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { ResourceDetailProvider } from "~/features/resource/detail/Context";
import { Button } from "~/shared/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { getResourceDetailResourceResourceIdGet } from "~/shared/generated/entry/entry";
import { toGraph } from "~/shared/lib/network";

/** Creation and saved selection editing use the same source/context boundary. */
export default function ClippingSource({
  resourceId,
  children,
}: { resourceId: string; children: ReactNode }) {
  const { user } = useAuth();
  const { data, error, isValidating, mutate } = useSWR(
    ["clipping-source", user?.uid, resourceId],
    async () => {
      const response = await getResourceDetailResourceResourceIdGet(resourceId);
      if (response.status !== 200)
        throw new Error(
          "元のリソースを読み込めないため、選択を編集できません。保存済みの本文はそのまま残ります。",
        );
      return response.data;
    },
    {
      errorRetryCount: 0,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: true,
    },
  );
  if (!data || error || isValidating)
    return (
      <>
        <DialogHeader>
          <DialogTitle>切り抜きの選択</DialogTitle>
          <DialogDescription>
            元のリソースから単文を読み込みます。
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <>
            <p role="alert">{error.message}</p>
            <Button variant="outline" onClick={() => void mutate()}>
              再読み込み
            </Button>
          </>
        ) : (
          <output>リソースを読み込み中…</output>
        )}
      </>
    );
  return (
    <ResourceDetailProvider
      graph={toGraph(data.g)}
      uids={data.uids}
      terms={data.terms}
      rootId={data.resource_info.resource.uid}
      resource_info={data.resource_info}
    >
      {children}
    </ResourceDetailProvider>
  );
}
