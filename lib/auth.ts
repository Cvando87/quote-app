import "server-only";
import { getIdentity } from "../cursor/identity.js";
import { readSession } from "./google-auth";
import { PlanError } from "./validate";

export type DataStage = "production" | "preview";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
  stage: DataStage;
};

const NO_STORE = { "cache-control": "private, no-store", "content-type": "application/json" };

function stageOf(value: unknown): DataStage {
  return value === "preview" ? "preview" : "production";
}

export function crossSiteBlock(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) {
    return Response.json({ error: "Cross-site request refused." }, { status: 403, headers: NO_STORE });
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return Response.json({ error: "Cross-site request refused." }, { status: 403, headers: NO_STORE });
  }
  return null;
}

export async function viewerFrom(request: Request | Headers): Promise<Viewer | { verified: false; reason: string }> {
  const account = await readSession(request);
  if (!account) return { verified: false, reason: "google_sign_in_required" };
  const identity = (await getIdentity(request)) as { verified?: boolean; stage?: string };
  return {
    sub: account.sub,
    name: account.name,
    email: account.email,
    stage: identity.verified ? stageOf(identity.stage) : "production",
  };
}

export async function requirePerson(request: Request, mutate: boolean): Promise<Viewer | Response> {
  if (mutate) {
    const blocked = crossSiteBlock(request);
    if (blocked) return blocked;
  }
  const viewer = await viewerFrom(request);
  if (!("sub" in viewer)) {
    return Response.json({ error: "Sign in with Google to use plan sketches." }, { status: 401, headers: NO_STORE });
  }
  return viewer;
}

export function isViewer(value: Viewer | Response): value is Viewer {
  return !(value instanceof Response);
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

export function publicError(error: unknown): Response {
  if (error instanceof PlanError) return json({ error: error.message }, 400);
  console.error("plan request failed");
  return json({ error: "The plan could not be saved. Try again." }, 500);
}
