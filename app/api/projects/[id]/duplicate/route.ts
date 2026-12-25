import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { isProjectId } from "@/lib/ids";
import { duplicateProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const { id } = await context.params;
  if (!isProjectId(id)) return json({ error: "Unknown project." }, 404);
  try {
    const project = await duplicateProject(viewer.stage, viewer, id);
    if (!project) return json({ error: "Unknown project." }, 404);
    return json({ project }, 201);
  } catch (error) {
    return publicError(error);
  }
}
