import { normalizeDocument } from "./validate";
import type { PlanDocument } from "./types";

export const PLAN_FILE_EXTENSION = ".tscplan.json";

export type PlanClient = {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
};

export type PlanImage = {
  contentType: string;
  data: string;
};

export type PlanFile = {
  format: "tsc-plan";
  version: 2;
  savedAt: string;
  client: PlanClient;
  document: PlanDocument;
  images: Record<string, PlanImage>;
};

export function planFileName(clientName: string): string {
  const base = clientName.trim().replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan";
  return `${base}${PLAN_FILE_EXTENSION}`;
}

export function imageIdsIn(document: PlanDocument): string[] {
  const ids = new Set<string>();
  for (const level of document.levels) {
    for (const photo of level.photos) {
      for (const id of photo.imageIds) ids.add(id);
    }
  }
  return [...ids];
}

export function remapPlanImages(document: PlanDocument, map: Map<string, string>): PlanDocument {
  const next = structuredClone(document);
  for (const level of next.levels) {
    for (const photo of level.photos) {
      photo.imageIds = photo.imageIds.map((id) => map.get(id)).filter((id): id is string => Boolean(id));
    }
  }
  return next;
}

export function buildPlanFile(client: PlanClient, document: PlanDocument, images: Record<string, PlanImage>): PlanFile {
  return {
    format: "tsc-plan",
    version: 2,
    savedAt: new Date().toISOString(),
    client,
    document,
    images,
  };
}

export function parsePlanFile(value: unknown): PlanFile {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  if (!record) throw new Error("That file is not a TSC plan.");
  const source = record.project && typeof record.project === "object" ? (record.project as Record<string, unknown>) : record;
  const clientSource = record.client && typeof record.client === "object" ? (record.client as Record<string, unknown>) : source;
  const documentValue = source.document ?? record.document ?? (record.format === "tsc-plan" ? null : source);
  if (!documentValue || typeof documentValue !== "object") throw new Error("That file has no drawing.");
  const images = readImages(record.images);
  return {
    format: "tsc-plan",
    version: 2,
    savedAt: typeof record.savedAt === "string" ? record.savedAt : new Date().toISOString(),
    client: {
      name: text(clientSource.name ?? clientSource.clientName),
      phone: text(clientSource.phone ?? clientSource.clientPhone),
      email: text(clientSource.email ?? clientSource.clientEmail),
      address: text(clientSource.address ?? clientSource.jobAddress),
      notes: text(clientSource.notes),
    },
    document: normalizeDocument(documentValue),
    images,
  };
}

function readImages(value: unknown): Record<string, PlanImage> {
  if (!value || typeof value !== "object") return {};
  const images: Record<string, PlanImage> = {};
  for (const [id, item] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(id) || !item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const contentType = record.contentType === "image/png" ? "image/png" : record.contentType === "image/jpeg" ? "image/jpeg" : "";
    const data = typeof record.data === "string" ? record.data.replace(/\s/g, "") : "";
    if (!contentType || !data || data.length > 2_600_000) continue;
    images[id] = { contentType, data };
  }
  return images;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
