import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { createProject, readDocument } from "@/lib/projects";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const source = record.project && typeof record.project === "object" ? (record.project as Record<string, unknown>) : record;
    const document = readDocument(source.document ?? source);
    const project = await createProject(viewer.stage, viewer, source, document);
    return json({ project }, 201);
  } catch (error) {
    return publicError(error);
  }
}
