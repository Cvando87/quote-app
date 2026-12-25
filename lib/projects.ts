import "server-only";
import type { DataStage } from "./auth";
import { sql } from "./db";
import { copyProjectImages } from "./images";
import { PlanError, normalizeDocument, normalizeProjectFields } from "./validate";
import type { PlanDocument, ProjectRecord } from "./types";

type Row = {
  id: string;
  name: string;
  client_name: string;
  client_phone: string;
  client_email: string;
  job_address: string;
  job_date: string;
  notes: string;
  document: unknown;
  revision: number;
  created_by_name: string;
  updated_by_name: string;
  created_at: string | Date;
  updated_at: string | Date;
};

function table(stage: DataStage): "public.projects" | "preview.projects" {
  return stage === "preview" ? "preview.projects" : "public.projects";
}

function stamp(value: string | Date): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function toRecord(row: Row): ProjectRecord {
  const raw = typeof row.document === "string" ? JSON.parse(row.document) : row.document;
  return {
    id: row.id,
    name: row.name,
    clientName: row.client_name,
    clientPhone: row.client_phone ?? "",
    clientEmail: row.client_email ?? "",
    jobAddress: row.job_address,
    jobDate: row.job_date,
    notes: row.notes,
    document: normalizeDocument(raw),
    revision: Number(row.revision),
    createdByName: row.created_by_name,
    updatedByName: row.updated_by_name,
    createdAt: stamp(row.created_at),
    updatedAt: stamp(row.updated_at),
  };
}

const COLUMNS = `id, name, client_name, client_phone, client_email, job_address, job_date, notes, document, revision,
  created_by_name, updated_by_name, created_at, updated_at`;

export async function listProjects(stage: DataStage): Promise<ProjectRecord[]> {
  const rows = await sql<Row>(
    `select ${COLUMNS} from ${table(stage)} order by updated_at desc limit 200`,
  );
  return rows.map(toRecord);
}

export async function getProject(stage: DataStage, id: string): Promise<ProjectRecord | null> {
  const rows = await sql<Row>(`select ${COLUMNS} from ${table(stage)} where id = $1`, [id]);
  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createProject(
  stage: DataStage,
  viewer: { sub: string; name: string },
  input: unknown,
  document: PlanDocument,
): Promise<ProjectRecord> {
  const fields = normalizeProjectFields(input);
  const id = crypto.randomUUID();
  const rows = await sql<Row>(
    `insert into ${table(stage)}
      (id, name, client_name, client_phone, client_email, job_address, job_date, notes, document, revision,
       created_by_sub, created_by_name, updated_by_sub, updated_by_name)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, 1, $10, $11, $10, $11)
     returning ${COLUMNS}`,
    [
      id,
      fields.name || fields.clientName || "New project",
      fields.clientName,
      fields.clientPhone,
      fields.clientEmail,
      fields.jobAddress,
      fields.jobDate,
      fields.notes,
      JSON.stringify(document),
      viewer.sub,
      viewer.name,
    ],
  );
  return toRecord(rows[0]);
}

export async function updateProject(
  stage: DataStage,
  viewer: { sub: string; name: string },
  id: string,
  input: unknown,
  document: PlanDocument,
  baseRevision: number,
): Promise<{ kind: "ok"; project: ProjectRecord } | { kind: "conflict"; project: ProjectRecord } | { kind: "missing" }> {
  const fields = normalizeProjectFields(input);
  const rows = await sql<Row>(
    `update ${table(stage)}
        set name = $1,
            client_name = $2,
            client_phone = $3,
            client_email = $4,
            job_address = $5,
            job_date = $6,
            notes = $7,
            document = $8::jsonb,
            revision = revision + 1,
            updated_by_sub = $9,
            updated_by_name = $10,
            updated_at = now()
      where id = $11 and revision = $12
      returning ${COLUMNS}`,
    [
      fields.name || fields.clientName || "New project",
      fields.clientName,
      fields.clientPhone,
      fields.clientEmail,
      fields.jobAddress,
      fields.jobDate,
      fields.notes,
      JSON.stringify(document),
      viewer.sub,
      viewer.name,
      id,
      baseRevision,
    ],
  );
  if (rows[0]) return { kind: "ok", project: toRecord(rows[0]) };
  const current = await getProject(stage, id);
  if (!current) return { kind: "missing" };
  return { kind: "conflict", project: current };
}

export async function deleteProject(stage: DataStage, id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(`delete from ${table(stage)} where id = $1 returning id`, [id]);
  return rows.length > 0;
}

export async function duplicateProject(
  stage: DataStage,
  viewer: { sub: string; name: string },
  id: string,
): Promise<ProjectRecord | null> {
  const source = await getProject(stage, id);
  if (!source) return null;
  const name = source.name.startsWith("Copy of ") ? source.name : `Copy of ${source.name}`;
  const created = await createProject(
    stage,
    viewer,
    {
      name: name.slice(0, 160),
      clientName: source.clientName,
      clientPhone: source.clientPhone,
      clientEmail: source.clientEmail,
      jobAddress: source.jobAddress,
      jobDate: source.jobDate,
      notes: source.notes,
    },
    source.document,
  );
  const remapped = await copyProjectImages(stage, id, created.id, created.document);
  const changed = JSON.stringify(remapped) !== JSON.stringify(created.document);
  if (!changed) return created;
  const updated = await updateProject(stage, viewer, created.id, created, remapped, created.revision);
  return updated.kind === "ok" ? updated.project : created;
}

export function readDocument(value: unknown): PlanDocument {
  try {
    return normalizeDocument(value);
  } catch (error) {
    if (error instanceof PlanError) throw error;
    throw new PlanError("The plan file could not be read.");
  }
}
