import "server-only";
import type { DataStage } from "./auth";
import { sql } from "./db";
import type { PlanDocument } from "./types";

function table(stage: DataStage): "public.project_images" | "preview.project_images" {
  return stage === "preview" ? "preview.project_images" : "public.project_images";
}

type ImageRow = {
  id: string;
  content_type: string;
  bytes: Uint8Array | Buffer | string;
};

export function decodeImage(dataUrl: string): { bytes: Buffer; contentType: string } | null {
  const match = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const bytes = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  if (bytes.length < 16 || bytes.length > 1_800_000) return null;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (match[1].toLowerCase() === "png" ? !png : !jpeg) return null;
  return { bytes, contentType: png ? "image/png" : "image/jpeg" };
}

export async function saveProjectImage(stage: DataStage, projectId: string, bytes: Buffer, contentType: string): Promise<string> {
  const id = crypto.randomUUID();
  await sql(`insert into ${table(stage)} (id, project_id, content_type, bytes) values ($1, $2, $3, $4)`, [
    id,
    projectId,
    contentType,
    bytes,
  ]);
  return id;
}

export async function readProjectImage(
  stage: DataStage,
  projectId: string,
  imageId: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const rows = await sql<ImageRow>(
    `select id, content_type, bytes from ${table(stage)} where project_id = $1 and id = $2`,
    [projectId, imageId],
  );
  const row = rows[0];
  if (!row) return null;
  return { bytes: asBytes(row.bytes), contentType: row.content_type };
}

export async function copyProjectImages(stage: DataStage, fromId: string, toId: string, document: PlanDocument): Promise<PlanDocument> {
  const rows = await sql<ImageRow>(`select id, content_type, bytes from ${table(stage)} where project_id = $1`, [fromId]);
  const map = new Map<string, string>();
  for (const row of rows) {
    const id = crypto.randomUUID();
    map.set(row.id, id);
    await sql(`insert into ${table(stage)} (id, project_id, content_type, bytes) values ($1, $2, $3, $4)`, [
      id,
      toId,
      row.content_type,
      asBytes(row.bytes),
    ]);
  }
  const next = structuredClone(document);
  for (const level of next.levels) {
    for (const photo of level.photos) {
      photo.imageIds = photo.imageIds.map((id) => map.get(id) ?? id);
    }
  }
  return next;
}

function asBytes(value: Uint8Array | Buffer | string): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (typeof value === "string" && value.startsWith("\\x")) return Uint8Array.from(Buffer.from(value.slice(2), "hex"));
  if (typeof value === "string") return Uint8Array.from(Buffer.from(value, "base64"));
  return new Uint8Array();
}
