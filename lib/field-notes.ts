import type { Level, MarkupMark } from "./types";

export type FieldNoteRow = {
  pin: string;
  title: string;
  details: string;
  photoFiles: string;
};

export function notedMarkups(level: Level): Array<{ pin: string; mark: MarkupMark }> {
  let highlight = 0;
  let pen = 0;
  const rows: Array<{ pin: string; mark: MarkupMark }> = [];
  for (const mark of level.markups ?? []) {
    if (!mark.note.trim()) continue;
    if (mark.kind === "highlight") {
      highlight += 1;
      rows.push({ pin: `H${highlight}`, mark });
    } else {
      pen += 1;
      rows.push({ pin: `D${pen}`, mark });
    }
  }
  return rows;
}

export function fieldNoteRows(level: Level): FieldNoteRow[] {
  const rows: FieldNoteRow[] = [];
  for (const note of level.notes) {
    rows.push({
      pin: `N${note.n}`,
      title: note.title || "Note",
      details: [note.trade, note.body.trim()].filter(Boolean).join(" — "),
      photoFiles: "",
    });
  }
  for (const photo of level.photos) {
    rows.push({
      pin: `P${photo.n}`,
      title: photo.caption.trim() || "Photo",
      details: `Camera ${photo.rotation}°`,
      photoFiles: photo.imageIds.map((_, index) => `P${photo.n}_${index + 1}.jpg`).join(", "),
    });
  }
  for (const callout of level.callouts) {
    const details = callout.note.trim();
    if (!callout.label.trim() && !details) continue;
    rows.push({
      pin: "Callout",
      title: callout.label.trim() || "Callout",
      details,
      photoFiles: "",
    });
  }
  for (const row of notedMarkups(level)) {
    rows.push({
      pin: row.pin,
      title: row.mark.kind === "highlight" ? "Highlight" : "Pen",
      details: row.mark.note.trim(),
      photoFiles: "",
    });
  }
  return rows;
}

export function levelHasFieldNotes(level: Level): boolean {
  return fieldNoteRows(level).length > 0;
}
