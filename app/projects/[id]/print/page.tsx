import { connection } from "next/server";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";
import { SignedOut } from "@/components/signed-out";
import { viewerFrom, type Viewer } from "@/lib/auth";
import { isProjectId } from "@/lib/ids";
import { getProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!isProjectId(id)) notFound();
  const viewer = await viewerFrom(await headers());
  if (!isPerson(viewer)) return <SignedOut />;
  const project = await getProject(viewer.stage, id);
  if (!project) notFound();
  return (
    <div className="print-stage">
      <div className="print-toolbar no-print">
        <Link href={`/projects/${id}`} className="btn">
          Back to sketch
        </Link>
        <PrintActions title={project.clientName || "Plan sketch"} />
      </div>
      <PrintSheet project={project} />
    </div>
  );
}

function isPerson(value: Viewer | { verified: false; reason: string }): value is Viewer {
  return "sub" in value;
}
