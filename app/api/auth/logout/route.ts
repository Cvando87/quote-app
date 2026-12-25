import { crossSiteBlock } from "@/lib/auth";
import { clearSessionCookie } from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = crossSiteBlock(request);
  if (blocked) return blocked;
  return Response.json(
    { ok: true },
    { headers: { "cache-control": "private, no-store", "set-cookie": clearSessionCookie(request) } },
  );
}
