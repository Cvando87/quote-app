import { useId } from "react";
import { rotatedBox, spanEnds } from "@/lib/cad";
import { add, mul, wallNormal, wallUnit } from "@/lib/geometry";
import { polygonPoints } from "@/lib/placement";
import type { Selection } from "@/lib/selection";
import { statusDash, statusTone, type Level, type Point, type RailSide } from "@/lib/types";

export function StructureMarks({ level, selection, paper, part }: { level: Level; selection: Selection; paper: string; part: "zones" | "marks" }) {
  if (part === "zones") {
    return (
      <g>
        {level.zones.map((zone) => (
          <ZoneHatch key={zone.id} points={zone.points} angle={zone.boardAngle} status={zone.status} selected={selection?.type === "zone" && selection.id === zone.id} />
        ))}
      </g>
    );
  }
  return (
    <g>
      {level.landings.map((landing) => {
        const corners = rotatedBox({ x: landing.x, y: landing.y }, landing.widthIn, landing.depthIn, landing.rotation);
        const ink = statusTone(landing.status).ink;
        const selected = selection?.type === "landing" && selection.id === landing.id;
        return (
          <g key={landing.id}>
            <polygon
              points={polygonPoints(corners)}
              fill={landing.status === "remodel" ? statusTone(landing.status).wash : paper}
              stroke={selected ? "#c9863a" : ink}
              strokeWidth={1}
              strokeDasharray={statusDash(landing.status)}
            />
            <RailLines corners={corners} rails={landing.rails} stroke={selected ? "#c9863a" : ink} />
          </g>
        );
      })}
      {level.stairs.map((stair) => {
        const corners = rotatedBox({ x: stair.x, y: stair.y }, stair.widthIn, stair.lengthIn, stair.rotation);
        const ink = statusTone(stair.status).ink;
        const selected = selection?.type === "stair" && selection.id === stair.id;
        const treads = [];
        for (let step = 1; step < stair.treads; step += 1) {
          const t = step / stair.treads;
          treads.push([
            mix(corners[0], corners[3], t),
            mix(corners[1], corners[2], t),
          ]);
        }
        const mid = mix(corners[0], corners[2], 0.5);
        const nose = stair.direction === "up" ? mix(corners[0], corners[1], 0.5) : mix(corners[3], corners[2], 0.5);
        const tail = stair.direction === "up" ? mix(corners[3], corners[2], 0.5) : mix(corners[0], corners[1], 0.5);
        return (
          <g key={stair.id} stroke={selected ? "#c9863a" : ink} fill="none" strokeDasharray={statusDash(stair.status)}>
            <polygon points={polygonPoints(corners)} strokeWidth={1.1} fill={stair.status === "remodel" ? statusTone(stair.status).wash : "none"} />
            {treads.map((pair, index) => (
              <line key={index} x1={pair[0].x} y1={pair[0].y} x2={pair[1].x} y2={pair[1].y} strokeWidth={0.55} />
            ))}
            <RailLines corners={corners} rails={stair.rails} stroke={selected ? "#c9863a" : ink} />
            <line x1={tail.x} y1={tail.y} x2={nose.x} y2={nose.y} strokeWidth={0.9} />
            <polygon points={arrowHead(tail, nose)} fill={selected ? "#c9863a" : ink} stroke="none" />
            <text x={mid.x} y={mid.y} textAnchor="middle" fontSize={4} fontWeight={700} stroke="none" fill={ink}>
              {stair.direction === "up" ? "UP" : "DN"}
            </text>
          </g>
        );
      })}
      {level.beams.map((beam) => {
        const normal = wallNormal(beam);
        const unit = wallUnit(beam);
        const ink = statusTone(beam.status).ink;
        const selected = selection?.type === "beam" && selection.id === beam.id;
        const offset = mul(normal, beam.style === "drop" ? 2.2 : 1.4);
        const mid = mix(beam.a, beam.b, 0.5);
        let degrees = (Math.atan2(unit.y, unit.x) * 180) / Math.PI;
        if (degrees > 90 || degrees < -90) degrees += 180;
        return (
          <g key={beam.id} stroke={selected ? "#c9863a" : ink} strokeDasharray={statusDash(beam.status)}>
            <line x1={add(beam.a, offset).x} y1={add(beam.a, offset).y} x2={add(beam.b, offset).x} y2={add(beam.b, offset).y} strokeWidth={0.8} />
            <line x1={add(beam.a, mul(offset, -1)).x} y1={add(beam.a, mul(offset, -1)).y} x2={add(beam.b, mul(offset, -1)).x} y2={add(beam.b, mul(offset, -1)).y} strokeWidth={0.8} />
            <line
              x1={beam.a.x}
              y1={beam.a.y}
              x2={beam.b.x}
              y2={beam.b.y}
              strokeWidth={0.6}
              strokeDasharray={beam.style === "ridge" ? "2 2" : "7 3"}
            />
            <text x={mid.x} y={mid.y - 5} textAnchor="middle" fontSize={3.6} fill={ink} stroke="none" fontWeight={700} transform={`rotate(${degrees} ${mid.x} ${mid.y - 5})`}>
              {beam.size}
            </text>
          </g>
        );
      })}
      {level.spans.map((span) => {
        const ends = spanEnds(span.x, span.y, span.rotation, span.lengthIn);
        const ink = statusTone(span.status).ink;
        const selected = selection?.type === "span" && selection.id === span.id;
        const radians = (span.rotation * Math.PI) / 180;
        const label = { x: span.x + Math.sin(radians) * 26, y: span.y - Math.cos(radians) * 26 };
        const chip = span.callout.length * 2.15;
        return (
          <g key={span.id} stroke={selected ? "#c9863a" : ink} fill={selected ? "#c9863a" : ink} strokeDasharray={statusDash(span.status)}>
            <line x1={ends.a.x} y1={ends.a.y} x2={ends.b.x} y2={ends.b.y} strokeWidth={0.9} />
            <polygon points={arrowHead(ends.a, ends.b)} stroke="none" />
            <rect x={label.x - chip} y={label.y - 4.2} width={chip * 2} height={5.4} fill={paper} stroke="none" />
            <text x={label.x} y={label.y} textAnchor="middle" fontSize={3.5} fontWeight={700} stroke="none">
              {span.callout}
            </text>
          </g>
        );
      })}
      {level.posts.map((post) => {
        const ink = statusTone(post.status).ink;
        const selected = selection?.type === "post" && selection.id === post.id;
        return (
          <g key={post.id} stroke={selected ? "#c9863a" : ink} fill={paper} strokeDasharray={statusDash(post.status)}>
            {post.footing ? <circle cx={post.x} cy={post.y} r={9} strokeDasharray="2 1.5" fill="none" /> : null}
            <rect x={post.x - 3} y={post.y - 3} width={6} height={6} strokeWidth={1.1} />
            <rect x={post.x + 11} y={post.y - 16} width={Math.max(16, post.size.length * 2.3)} height={5.2} fill={paper} stroke="none" />
            <text x={post.x + 12} y={post.y - 12} fontSize={3.5} fontWeight={700} stroke="none" fill={ink}>
              {post.size}
            </text>
          </g>
        );
      })}
      {level.callouts.map((callout) => {
        const ink = statusTone(callout.status).ink;
        const selected = selection?.type === "callout" && selection.id === callout.id;
        const d = 4.5;
        return (
          <g key={callout.id} stroke={selected ? "#c9863a" : ink} fill={paper}>
            <polygon points={`${callout.x},${callout.y - d} ${callout.x + d},${callout.y} ${callout.x},${callout.y + d} ${callout.x - d},${callout.y}`} strokeWidth={1} />
            <text x={callout.x + 6} y={callout.y + 1} fontSize={3.6} fontWeight={700} stroke="none" fill={ink}>
              {callout.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function ZoneHatch({ points, angle, status, selected }: { points: Point[]; angle: number; status: Level["zones"][number]["status"]; selected: boolean }) {
  const clip = `zone-${useId().replace(/:/g, "")}`;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const lines = [];
  const span = Math.max(maxX - minX, maxY - minY) + 40;
  for (let offset = -span; offset <= span; offset += 6) {
    lines.push(offset);
  }
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <polygon points={polygonPoints(points)} />
        </clipPath>
      </defs>
      <polygon points={polygonPoints(points)} fill={selected ? "#e7d3b0" : statusTone(status).wash} fillOpacity={0.45} stroke={selected ? "#c9863a" : statusTone(status).ink} strokeWidth={0.6} strokeDasharray={statusDash(status)} />
      <g clipPath={`url(#${clip})`} transform={`rotate(${angle} ${(minX + maxX) / 2} ${(minY + maxY) / 2})`}>
        {lines.map((offset) => (
          <line key={offset} x1={minX - 20} y1={(minY + maxY) / 2 + offset} x2={maxX + 20} y2={(minY + maxY) / 2 + offset} stroke="#c4b49a" strokeWidth={0.45} />
        ))}
      </g>
    </g>
  );
}

function RailLines({ corners, rails, stroke }: { corners: Point[]; rails: RailSide; stroke: string }) {
  if (rails === "none" || corners.length < 4) return null;
  const left = rails === "left" || rails === "both";
  const right = rails === "right" || rails === "both";
  const inset = (a: Point, b: Point, toward: Point) => {
    const dx = toward.x - a.x;
    const dy = toward.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (dx / len) * 2.2;
    const oy = (dy / len) * 2.2;
    return {
      x1: a.x + ox,
      y1: a.y + oy,
      x2: b.x + ox,
      y2: b.y + oy,
    };
  };
  const leftLine = inset(corners[0], corners[3], corners[1]);
  const rightLine = inset(corners[1], corners[2], corners[0]);
  const endLine = inset(corners[3], corners[2], corners[0]);
  return (
    <g stroke={stroke} fill="none">
      {left ? <line {...leftLine} strokeWidth={1.35} /> : null}
      {right ? <line {...rightLine} strokeWidth={1.35} /> : null}
      {rails === "both" ? <line {...endLine} strokeWidth={1.15} /> : null}
    </g>
  );
}

function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function arrowHead(from: Point, to: Point): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const tip = to;
  const base = { x: tip.x - ux * 7, y: tip.y - uy * 7 };
  const left = { x: base.x - uy * 2.6, y: base.y + ux * 2.6 };
  const right = { x: base.x + uy * 2.6, y: base.y - ux * 2.6 };
  return `${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`;
}
