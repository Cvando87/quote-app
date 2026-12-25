import { crossSiteBlock } from "@/lib/auth";
import { createSessionCookie, localDevAllowed } from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!localDevAllowed()) {
    return Response.json({ error: "Not found." }, { status: 404, headers: { "cache-control": "private, no-store" } });
  }
  const blocked = crossSiteBlock(request);
  if (blocked) return blocked;
  const cookie = await createSessionCookie(
    { sub: "local:dev", email: "local-dev@localhost", name: "Local development" },
    request,
    true,
  );
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store", "set-cookie": cookie } });
}
