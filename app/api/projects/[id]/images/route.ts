import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { isProjectId } from "@/lib/ids";
import { decodeImage, saveProjectImage } from "@/lib/images";
import { getProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const { id } = await context.params;
  if (!isProjectId(id)) return json({ error: "Unknown project." }, 404);
  const body = await readJson(request, 2_600_000);
  if (body instanceof Response) return body;
  const dataUrl = body && typeof body === "object" && "dataUrl" in body ? String((body as { dataUrl?: unknown }).dataUrl ?? "") : "";
  const image = decodeImage(dataUrl);
  if (!image) return json({ error: "Use a JPEG or PNG under 1.8 MB." }, 400);
  try {
    const project = await getProject(viewer.stage, id);
    if (!project) return json({ error: "Unknown project." }, 404);
    const imageId = await saveProjectImage(viewer.stage, id, image.bytes, image.contentType);
    return json({ id: imageId }, 201);
  } catch (error) {
    return publicError(error);
  }
}
