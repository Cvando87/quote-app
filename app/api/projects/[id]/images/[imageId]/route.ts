import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { isProjectId } from "@/lib/ids";
import { readProjectImage } from "@/lib/images";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string; imageId: string }> }) {
  const viewer = await requirePerson(request, false);
  if (!isViewer(viewer)) return viewer;
  const { id, imageId } = await context.params;
  if (!isProjectId(id) || !isProjectId(imageId)) return json({ error: "Unknown photo." }, 404);
  try {
    const image = await readProjectImage(viewer.stage, id, imageId);
    if (!image) return json({ error: "Unknown photo." }, 404);
    return new Response(Buffer.from(image.bytes), {
      headers: {
        "content-type": image.contentType,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return publicError(error);
  }
}
