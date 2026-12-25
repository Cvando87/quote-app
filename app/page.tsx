import { connection } from "next/server";
import { headers } from "next/headers";
import { ProjectList } from "@/components/project-list";
import { SignedOut } from "@/components/signed-out";
import { viewerFrom, type Viewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await connection();
  const viewer = await viewerFrom(await headers());
  if (!isPerson(viewer)) return <SignedOut />;
  return <ProjectList viewerName={viewer.name} viewerEmail={viewer.email} stage={viewer.stage} />;
}

function isPerson(value: Viewer | { verified: false; reason: string }): value is Viewer {
  return "sub" in value;
}
