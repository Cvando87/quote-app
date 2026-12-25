import { pointOnRun, tick, type DimRun } from "@/lib/cad";
import { wallUnit } from "@/lib/geometry";

const INK = "#1a1f27";
const PAPER = "#f4f1e8";

export function DimensionMarks({ runs, selectedId }: { runs: DimRun[]; selectedId: string | null }) {
  return (
    <g>
      {runs.map((run) => {
        const along = wallUnit({ a: run.a, b: run.b });
        const markA = tick(run.a, along);
        const markB = tick(run.b, along);
        const mid = pointOnRun(run, 0.5);
        let degrees = (Math.atan2(along.y, along.x) * 180) / Math.PI;
        if (degrees > 90 || degrees < -90) degrees += 180;
        const selected = selectedId === run.id || selectedId === run.wallId;
        return (
          <g key={`${run.wallId ?? "m"}-${run.id}`} stroke={selected ? "#c9863a" : INK} fill={selected ? "#c9863a" : INK}>
            <line x1={run.from.x} y1={run.from.y} x2={run.a.x} y2={run.a.y} strokeWidth={0.4} />
            <line x1={run.to.x} y1={run.to.y} x2={run.b.x} y2={run.b.y} strokeWidth={0.4} />
            <line x1={run.a.x} y1={run.a.y} x2={run.b.x} y2={run.b.y} strokeWidth={0.55} />
            <line x1={markA.x1} y1={markA.y1} x2={markA.x2} y2={markA.y2} strokeWidth={0.9} />
            <line x1={markB.x1} y1={markB.y1} x2={markB.x2} y2={markB.y2} strokeWidth={0.9} />
            <g transform={`rotate(${degrees} ${mid.x} ${mid.y})`}>
              <rect x={mid.x - run.label.length * 1.7} y={mid.y - 3.1} width={run.label.length * 3.4} height={6.2} fill={PAPER} stroke="none" />
              <text x={mid.x} y={mid.y + 1.3} textAnchor="middle" fontSize={4.3} fontWeight={600} stroke="none">
                {run.label}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
}
