import "server-only";
import { json } from "./auth";

export async function readJson(request: Request, limit = 1_500_000): Promise<unknown | Response> {
  const raw = await request.text();
  if (raw.length > limit) return json({ error: "That file is too large." }, 413);
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return json({ error: "That request was not valid JSON." }, 400);
  }
}
