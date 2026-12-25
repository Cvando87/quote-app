import { crossSiteBlock } from "@/lib/auth";
import { AuthError, clearSessionCookie, createSessionCookie, emailAllowed, verifyGoogleCredential } from "@/lib/google-auth";
import { readJson } from "@/lib/body";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = crossSiteBlock(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const credential = body && typeof body === "object" ? (body as { credential?: unknown }).credential : null;
  if (typeof credential !== "string" || credential.length < 20 || credential.length > 8000) {
    return Response.json({ error: "Google sign-in could not be verified." }, { status: 400, headers: noStore() });
  }
  try {
    const account = await verifyGoogleCredential(credential);
    if (!emailAllowed(account.email)) {
      return Response.json(
        { error: "restricted" },
        { status: 403, headers: { ...noStore(), "set-cookie": clearSessionCookie(request) } },
      );
    }
    return Response.json(
      { ok: true, name: account.name, email: account.email },
      { headers: { ...noStore(), "set-cookie": await createSessionCookie(account, request) } },
    );
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 401;
    const message = error instanceof AuthError ? error.message : "Google sign-in could not be verified.";
    return Response.json({ error: message }, { status, headers: noStore() });
  }
}

function noStore(): Record<string, string> {
  return { "cache-control": "private, no-store" };
}
