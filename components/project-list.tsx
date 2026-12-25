"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HouseMark } from "@/components/icons";
import { SignOutButton } from "@/components/sign-out-button";
import { readPlanFile, storePlanImages } from "@/components/plan-file";
import type { ProjectRecord } from "@/lib/types";

export function ProjectList({
  viewerName,
  viewerEmail,
  stage,
}: {
  viewerName: string;
  viewerEmail: string;
  stage: "production" | "preview";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startProject() {
    setBusy(true);
    setError("");
    try {
      const project = await send("/api/projects", "POST", { name: "New project" });
      router.push(`/projects/${project.id}`);
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  }

  async function openPlan(file: File) {
    setBusy(true);
    setError("");
    try {
      const plan = await readPlanFile(file);
      const created = await send("/api/projects", "POST", {
        name: plan.client.name || "New project",
        clientName: plan.client.name,
        clientPhone: plan.client.phone,
        clientEmail: plan.client.email,
        jobAddress: plan.client.address,
        notes: plan.client.notes,
        document: plan.document,
      });
      const document = await storePlanImages(created.id, plan);
      const saved = await send(`/api/projects/${created.id}`, "PATCH", {
        name: plan.client.name || "New project",
        clientName: plan.client.name,
        clientPhone: plan.client.phone,
        clientEmail: plan.client.email,
        jobAddress: plan.client.address,
        notes: plan.client.notes,
        document,
        baseRevision: created.revision,
      });
      router.push(`/projects/${saved.id}`);
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  }

  return (
    <div className="app list-app">
      <header className="topbar">
        <div className="brand">
          <HouseMark />
          <span>
            <strong>Thomas Street Construction</strong>
            <em>Plan Sketch</em>
          </span>
        </div>
        <div className="who-block">
          <p className="who">Signed in as {viewerName}</p>
          <p className="who-email">{viewerEmail}</p>
          <SignOutButton />
        </div>
      </header>
      {stage === "preview" ? <p className="banner">This is a preview copy. It does not change the live projects.</p> : null}
      <main className="list-main">
        <section className="start-card">
          <h1>Plan Sketch</h1>
          <p>Start a new floor plan, or open a plan file saved in Google Drive.</p>
          <div className="start-actions">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void startProject()}>
              {busy ? "Opening…" : "Start a new project"}
            </button>
            <label className="btn file-btn">
              Open from Drive
              <input
                type="file"
                accept=".tscplan.json,.tscplan,.json,application/json"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void openPlan(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="start-hint">Save to Drive writes a plan file with the drawing, client information, blueprint notes, and photo pins. On a phone, the share sheet can send that file to Drive. Open from Drive uses the file picker.</p>
          {error ? <p className="banner warn">{error}</p> : null}
        </section>
      </main>
    </div>
  );
}

async function send(path: string, method: string, body: unknown): Promise<ProjectRecord> {
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as { project?: ProjectRecord; error?: string };
  if (!response.ok || !payload.project) throw new Error(payload.error || "The project could not be saved.");
  return payload.project;
}

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : "The project could not be saved.";
}
