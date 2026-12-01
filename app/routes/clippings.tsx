import AuthGuard from "~/features/auth/AuthGuard";
import ClippingPage from "~/features/clippings/ClippingPage";

export function meta() {
  return [{ title: "切り抜き | Tanbunism" }];
}
export default function ClippingsRoute() {
  return (
    <AuthGuard>
      <ClippingPage />
    </AuthGuard>
  );
}
