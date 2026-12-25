import {
  buildPlanFile,
  imageIdsIn,
  parsePlanFile,
  planFileName,
  remapPlanImages,
  type PlanClient,
  type PlanFile,
} from "@/lib/plan-file";
import type { PlanDocument, ProjectRecord } from "@/lib/types";

export function clientFromProject(project: Pick<ProjectRecord, "clientName" | "clientPhone" | "clientEmail" | "jobAddress" | "notes">): PlanClient {
  return {
    name: project.clientName,
    phone: project.clientPhone,
    email: project.clientEmail,
    address: project.jobAddress,
    notes: project.notes,
  };
}

export async function readPlanFile(file: File): Promise<PlanFile> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text()) as unknown;
  } catch {
    throw new Error("That file could not be read.");
  }
  return parsePlanFile(parsed);
}

export async function collectPlanFile(projectId: string, client: PlanClient, document: PlanDocument): Promise<File> {
  const images: PlanFile["images"] = {};
  for (const id of imageIdsIn(document)) {
    const response = await fetch(`/api/projects/${projectId}/images/${id}`);
    if (!response.ok) continue;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = response.headers.get("content-type")?.includes("png") ? "image/png" : "image/jpeg";
    images[id] = { contentType, data: bytesToBase64(bytes) };
  }
  const payload = buildPlanFile(client, document, images);
  return new File([JSON.stringify(payload)], planFileName(client.name), { type: "application/json" });
}

export async function savePlanToDrive(file: File): Promise<"saved" | "shared" | "downloaded" | "cancelled"> {
  const picker = window as Window & {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;
  };
  if (picker.showSaveFilePicker && !window.matchMedia("(pointer: coarse)").matches) {
    try {
      const handle = await picker.showSaveFilePicker({
        suggestedName: file.name,
        types: [{ description: "TSC plan", accept: { "application/json": [".tscplan.json", ".json"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
      return "saved";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  const share = { files: [file], title: file.name };
  if (navigator.canShare?.(share)) {
    try {
      await navigator.share(share);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(link.href);
  return "downloaded";
}

export async function storePlanImages(projectId: string, file: PlanFile): Promise<PlanDocument> {
  const map = new Map<string, string>();
  for (const [id, image] of Object.entries(file.images)) {
    const response = await fetch(`/api/projects/${projectId}/images`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dataUrl: `data:${image.contentType};base64,${image.data}` }),
    });
    if (!response.ok) continue;
    const body = (await response.json()) as { id?: string };
    if (body.id) map.set(id, body.id);
  }
  return remapPlanImages(file.document, map);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}
