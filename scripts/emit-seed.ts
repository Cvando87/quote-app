import { writeFileSync } from "node:fs";
import { DEMO_META, demoDocument } from "../lib/sample";

const document = demoDocument();
const json = JSON.stringify(document);
if (json.includes("$tscseed$")) throw new Error("Seed JSON collided with the dollar quote.");

function insert(schema: "public" | "preview"): string {
  return `insert into ${schema}.projects (
  id, name, client_name, job_address, job_date, notes, document, revision,
  created_by_sub, created_by_name, updated_by_sub, updated_by_name, created_at, updated_at
) values (
  '${DEMO_META.id}',
  '${sqlText(DEMO_META.name)}',
  '${sqlText(DEMO_META.clientName)}',
  '${sqlText(DEMO_META.jobAddress)}',
  '${DEMO_META.jobDate}',
  '${sqlText(DEMO_META.notes)}',
  $tscseed$${json}$tscseed$::jsonb,
  1,
  'seed:demo',
  'Sample project',
  'seed:demo',
  'Sample project',
  timestamptz '2026-12-10 15:00:00+00',
  timestamptz '2026-12-10 15:00:00+00'
)
on conflict (id) do nothing;
`;
}

function sqlText(value: string): string {
  return value.replaceAll("'", "''");
}

const sql = `-- Sample kitchen and bath remodel. Creator is a label, not a person.
${insert("public")}
${insert("preview")}
`;

writeFileSync(new URL("../migrations/002_seed_demo.sql", import.meta.url), sql);
console.log(`wrote seed · ${json.length} bytes · ${document.scope.length} scope lines`);
