import { Save } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "~/features/auth/AuthProvider";
import { Button } from "~/shared/components/ui/button";
import { type Clipping, clippingRequest } from "./api";

export type ClippingDraft = {
  resource_id: string;
  selected_ids: string[];
  title: string;
  text: string;
  include_title?: boolean;
  include_headings?: boolean;
};

export default function ClippingSaveButton({
  draft,
  onSaved,
  initial,
}: {
  draft?: ClippingDraft;
  onSaved?: (saved: Clipping) => void;
  initial?: Clipping;
}) {
  const { isAuthenticated } = useAuth();
  const attempt = useRef<{ key: string; uid: string } | null>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<{ key: string; clipping: Clipping }>();
  const key = draft ? JSON.stringify(draft) : "";
  if (!isAuthenticated) return null;
  async function save() {
    if (!draft || locked.current) return;
    if (!attempt.current || attempt.current.key !== key)
      attempt.current = { key, uid: crypto.randomUUID() };
    const uid = attempt.current.uid;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const content = {
        title: draft.title,
        text: draft.text,
        selected_ids: draft.selected_ids,
        include_title: draft.include_title,
        include_headings: draft.include_headings,
      };
      const clipping = initial
        ? await clippingRequest<Clipping>(`/${initial.uid}`, "PUT", {
            ...content,
            revision: initial.revision,
          })
        : await clippingRequest<Clipping>("", "POST", {
            ...draft,
            uid,
          });
      setSaved({ key, clipping });
      toast.success("切り抜きを保存しました");
      onSaved?.(clipping);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "保存できませんでした。",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {saved?.key === key && (
        <a
          className="text-sm underline"
          href={`/clippings?clip=${saved.clipping.uid}`}
        >
          切り抜きを開く
        </a>
      )}
      <Button
        disabled={!draft || busy || saved?.key === key}
        onClick={() => void save()}
      >
        <Save className="size-4" />
        {busy ? "保存中…" : initial ? "変更を保存" : "切り抜きを保存"}
      </Button>
    </div>
  );
}
