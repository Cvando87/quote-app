import { isViewer, json, publicError, requirePerson } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { createProject, listProjects } from "@/lib/projects";
import { blankDocument } from "@/lib/types";
import { readDocument } from "@/lib/projects";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request, false);
  if (!isViewer(viewer)) return viewer;
  try {
    const projects = await listProjects(viewer.stage);
    return json({ projects });
  } catch (error) {
    return publicError(error);
  }
}

export async function POST(request: Request) {
  const viewer = await requirePerson(request, true);
  if (!isViewer(viewer)) return viewer;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const document = record.document === undefined ? blankDocument() : readDocument(record.document);
    const project = await createProject(viewer.stage, viewer, record, document);
    return json({ project }, 201);
  } catch (error) {
    return publicError(error);
  }
}
