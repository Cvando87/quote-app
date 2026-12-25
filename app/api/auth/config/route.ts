import { googleClientId, googleConfigured, localDevAllowed } from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      configured: googleConfigured(),
      clientId: googleClientId(),
      localDev: localDevAllowed(),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
