"use client";

import { polygonPoints } from "@/lib/placement";
import type { Selection } from "@/lib/selection";
import { MARKUP_SWATCH, type Level, type MarkupMark, type Point } from "@/lib/types";

export function MarkupMarks({ level, selection, draft }: { level: Level; selection: Selection; draft?: MarkupMark | null }) {
  const marks = [...(level.markups ?? []), ...(draft ? [draft] : [])];
  return (
    <g>
      {marks.map((mark) => (
        <Mark key={mark.id} mark={mark} selected={selection?.type === "markup" && selection.id === mark.id} />
      ))}
    </g>
  );
}

function Mark({ mark, selected }: { mark: MarkupMark; selected: boolean }) {
  const swatch = MARKUP_SWATCH[mark.color] ?? MARKUP_SWATCH.yellow;
  const noteAt = centroid(mark.points);
  if (mark.shape === "box" && mark.points.length >= 4) {
    return (
      <g>
        <polygon points={polygonPoints(mark.points)} fill={swatch.wash} fillOpacity={0.34} stroke={selected ? "#c9863a" : swatch.ink} strokeWidth={selected ? 1.4 : 0.6} />
        {mark.note.trim() ? <NoteText at={noteAt} text={mark.note} ink={swatch.ink} /> : null}
      </g>
    );
  }
  const points = mark.points.map((point) => `${point.x},${point.y}`).join(" ");
  const width = mark.kind === "highlight" ? Math.max(8, mark.width) : Math.max(0.8, mark.width);
  return (
    <g>
      <polyline
        points={points}
        fill="none"
        stroke={selected ? "#c9863a" : mark.kind === "highlight" ? swatch.wash : swatch.ink}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={mark.kind === "highlight" ? 0.55 : 0.92}
      />
      {mark.note.trim() ? <NoteText at={noteAt} text={mark.note} ink={swatch.ink} /> : null}
    </g>
  );
}

function NoteText({ at, text, ink }: { at: Point; text: string; ink: string }) {
  const label = text.trim().slice(0, 42);
  const width = label.length * 2.4 + 6;
  return (
    <g>
      <rect x={at.x - width / 2} y={at.y - 3.2} width={width} height={6.2} rx={1} fill="#f4f1e8" stroke={ink} strokeWidth={0.4} />
      <text x={at.x} y={at.y + 1.2} textAnchor="middle" fontSize={3.2} fontWeight={700} fill={ink}>
        {label}
      </text>
    </g>
  );
}

function centroid(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  const sum = points.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}
