import { distance } from "@/lib/geometry";
import type { Selection } from "@/lib/selection";
import type { Level, Point } from "@/lib/types";

const INK = "#1a1f27";
const PAPER = "#f7f4ec";

export function MarkerLayer({ level, selection }: { level: Level; selection: Selection }) {
  return (
    <g>
      {level.notes.map((note) => {
        const selected = selection?.type === "note" && selection.id === note.id;
        const tip = { x: note.tipX, y: note.tipY };
        const pin = { x: note.x, y: note.y };
        const showLeader = distance(pin, tip) > 8;
        return (
          <g key={note.id}>
            {showLeader ? <Leader from={pin} to={tip} selected={selected} /> : null}
            <circle cx={note.x} cy={note.y} r={7.2} fill={selected ? "#c9863a" : PAPER} stroke={INK} strokeWidth={1.1} />
            <text x={note.x} y={note.y + 1.2} textAnchor="middle" fontSize={4.1} fontWeight={700} fill={selected ? "#1c140c" : INK}>
              N{note.n}
            </text>
          </g>
        );
      })}
      {level.photos.map((photo) => {
        const selected = selection?.type === "photo" && selection.id === photo.id;
        return (
          <g key={photo.id}>
            <CameraCone x={photo.x} y={photo.y} rotation={photo.rotation} selected={selected} />
            <circle cx={photo.x} cy={photo.y} r={7.2} fill={selected ? "#c9863a" : "#1a1f27"} stroke={PAPER} strokeWidth={1} />
            <text x={photo.x} y={photo.y + 1.3} textAnchor="middle" fontSize={4.1} fontWeight={700} fill={PAPER}>
              P{photo.n}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Leader({ from, to, selected }: { from: Point; to: Point; selected: boolean }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const start = { x: from.x + ux * 7.5, y: from.y + uy * 7.5 };
  const base = { x: to.x - ux * 5, y: to.y - uy * 5 };
  const left = { x: base.x - uy * 1.8, y: base.y + ux * 1.8 };
  const right = { x: base.x + uy * 1.8, y: base.y - ux * 1.8 };
  return (
    <g stroke={selected ? "#c9863a" : INK} fill={selected ? "#c9863a" : INK}>
      <line x1={start.x} y1={start.y} x2={base.x} y2={base.y} strokeWidth={0.7} />
      <polygon points={`${to.x},${to.y} ${left.x},${left.y} ${right.x},${right.y}`} stroke="none" />
    </g>
  );
}

function CameraCone({ x, y, rotation, selected }: { x: number; y: number; rotation: number; selected: boolean }) {
  const radians = (rotation * Math.PI) / 180;
  const spread = 0.42;
  const reach = 22;
  const tip = { x: x + Math.cos(radians) * 8, y: y + Math.sin(radians) * 8 };
  const left = { x: x + Math.cos(radians - spread) * reach, y: y + Math.sin(radians - spread) * reach };
  const right = { x: x + Math.cos(radians + spread) * reach, y: y + Math.sin(radians + spread) * reach };
  return <polygon points={`${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`} fill={selected ? "#e7c48a" : "#d7e4f2"} stroke="#1a5678" strokeWidth={0.6} opacity={0.9} />;
}
