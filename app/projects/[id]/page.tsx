import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Editor } from "@/components/editor";
import { SignedOut } from "@/components/signed-out";
import { viewerFrom, type Viewer } from "@/lib/auth";
import { isProjectId } from "@/lib/ids";
import { getProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!isProjectId(id)) notFound();
  const viewer = await viewerFrom(await headers());
  if (!isPerson(viewer)) return <SignedOut />;
  const project = await getProject(viewer.stage, id);
  if (!project) notFound();
  return <Editor initial={project} viewerName={viewer.name} viewerEmail={viewer.email} stage={viewer.stage} />;
}

function isPerson(value: Viewer | { verified: false; reason: string }): value is Viewer {
  return "sub" in value;
}
