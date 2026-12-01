import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";

export type ClippingSummary = {
  uid: string;
  title: string;
  resource_id: string;
  resource_name: string;
  revision: number;
  created: number;
  updated: number;
};
export type Clipping = ClippingSummary & {
  selected_ids: string[];
  text: string;
  valid: boolean;
  warnings: string[];
  include_title?: boolean | null;
  include_headings?: boolean | null;
};

export function clippingRequest<T>(
  path = "",
  method = "GET",
  body?: unknown,
): Promise<T> {
  return requestJson<T>(
    `${API_BASE_URL}/clippings${path}`,
    {
      method,
      cache: "no-store",
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    },
    { errorMessage: "切り抜きを取得・保存できませんでした。" },
  );
}
