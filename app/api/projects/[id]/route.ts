import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { isProjectId } from "@/lib/ids";
import { deleteProject, getProject, readDocument, updateProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const viewer = await requirePerson(request, false);
  if (!isViewer(viewer)) return viewer;
  const { id } = await context.params;
  if (!isProjectId(id)) return json({ error: "Unknown project." }, 404);
  try {
    const project = await getProject(viewer.stage, id);
    if (!project) return json({ error: "Unknown project." }, 404);
    return json({ project });
  } catch (error) {
    return publicError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const { id } = await context.params;
  if (!isProjectId(id)) return json({ error: "Unknown project." }, 404);
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const baseRevision = Number(record.baseRevision);
  if (!Number.isInteger(baseRevision) || baseRevision < 1) return json({ error: "Save was missing a revision." }, 400);
  try {
    const document = readDocument(record.document);
    const result = await updateProject(viewer.stage, viewer, id, record, document, baseRevision);
    if (result.kind === "missing") return json({ error: "Unknown project." }, 404);
    if (result.kind === "conflict") return json({ error: "Someone else saved this project.", project: result.project }, 409);
    return json({ project: result.project });
  } catch (error) {
    return publicError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const { id } = await context.params;
  if (!isProjectId(id)) return json({ error: "Unknown project." }, 404);
  try {
    const removed = await deleteProject(viewer.stage, id);
    if (!removed) return json({ error: "Unknown project." }, 404);
    return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return publicError(error);
  }
}
