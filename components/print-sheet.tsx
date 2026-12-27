import { FittedPlan } from "@/components/plan-scene";
import { fieldNoteRows, levelHasFieldNotes } from "@/lib/field-notes";
import { formatInches, formatQuantity, rectangleSize } from "@/lib/format";
import { roomSpaces } from "@/lib/geometry";
import { STATUS_TONES, statusTone, type PlanDocument, type ProjectRecord } from "@/lib/types";

export function PrintSheet({ project }: { project: ProjectRecord }) {
  const document = project.document;
  return (
    <article className="print-sheet">
      <header className="print-banner">
        <div>
          <h1>{project.clientName || "Plan sketch"}</h1>
          <p>
            <strong>Thomas Street Construction.</strong> Plan sketch for estimating. Field notes, not a construction document.
          </p>
        </div>
        <dl>
          <div>
            <dt>Client</dt>
            <dd>{project.clientName || "—"}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{project.clientPhone || "—"}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{project.clientEmail || "—"}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>{project.jobAddress || "—"}</dd>
          </div>
          <div>
            <dt>Scale</dt>
            <dd>{scaleLabel(document)}</dd>
          </div>
        </dl>
      </header>
      {project.notes.trim() ? <p className="print-notes"><strong>Blueprint notes. </strong>{project.notes.trim()}</p> : null}
      {document.levels.map((level) => {
        const spaces = roomSpaces(level);
        return (
          <section key={level.id} className="sheet-block">
            <h2>
              {level.name}
              <span>{level.sheet === "deck" ? "Deck" : "Floor"}</span>
            </h2>
            <FittedPlan
              level={level}
              className="print-plan"
              feetPerSquare={document.feetPerSquare}
              snapInches={document.snapInches}
              showGrid
              showScale
              wallAssemblies={document.wallAssemblies}
            />
            <ul className="room-line">
              {spaces.length === 0 ? <li>No closed rooms on this sheet.</li> : null}
              {spaces.map((space) => {
                const size = rectangleSize(space.points);
                const dims = size ? `${formatInches(size.width)} × ${formatInches(size.height)} · ` : "";
                return (
                  <li key={space.id}>
                    {space.name} — {dims}
                    {formatQuantity(space.areaSf)} SF
                  </li>
                );
              })}
            </ul>
            <h3>Scope for {level.name}</h3>
            {document.scope.filter((item) => item.levelId === level.id).length === 0 ? <p>No scope lines on this layer.</p> : (
              <table>
                <thead>
                  <tr>
                    <th>Trade</th>
                    <th>Status</th>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Location</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {document.scope.filter((item) => item.levelId === level.id).map((item) => (
                    <tr key={item.id}>
                      <td>{item.category}</td>
                      <td>{item.status ? statusTone(item.status).label : ""}</td>
                      <td>{item.description}</td>
                      <td>{formatQuantity(item.quantity)}</td>
                      <td>{item.unit}</td>
                      <td>{item.location}</td>
                      <td>{item.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
      <section className="legend" aria-label="Symbol legend">
        <h2>Legend</h2>
        <ul>
          <li><span className="swatch wall-out" />Exterior wall, filled</li>
          <li><span className="swatch wall-in" />Interior wall, framed</li>
          <li><span className="swatch hatch" />Foundation or retaining, hatched</li>
          <li><span className="swatch window" />Window, glazing and sill</li>
          <li><span className="swatch door" />Door, swing and jambs</li>
          <li>Beam, post, joist arrow, stair, landing</li>
          <li>N# note pin · P# photo pin with camera direction · H# highlight · D# pen</li>
          {STATUS_TONES.map((tone) => (
            <li key={tone.id}>
              <i style={{ background: tone.ink }} />
              {tone.label}
            </li>
          ))}
          <li>Base, upper, tall, island, vanity cabinets</li>
          <li>WC toilet · tub · shower · sink · WH water heater</li>
          <li>Outlet, GFCI, 220V, switch, light, recessed, fan, panel, smoke/CO</li>
        </ul>
        <p>New is navy drafting. Existing is muted gray to remain. Remodel is amber. Demo is a red dashed tear-out.</p>
      </section>
      <section className="scope-print">
        <h2>Scope of work</h2>
        <p>No prices. Quantities are for the quote that comes next. Lines above are grouped with each layer.</p>
        {document.scope.length === 0 ? <p>No scope lines yet.</p> : null}
        <table>
          <thead>
            <tr>
              <th>Done</th>
              <th>Trade</th>
              <th>Status</th>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Location</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {document.scope.map((item) => (
              <tr key={item.id} className={item.done ? "done" : ""}>
                <td>{item.done ? "Yes" : ""}</td>
                <td>{item.category}</td>
                <td>{item.status ? statusTone(item.status).label : ""}</td>
                <td>{item.description}</td>
                <td>{formatQuantity(item.quantity)}</td>
                <td>{item.unit}</td>
                <td>{item.location}</td>
                <td>{item.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="note-appendix">
        <h2>Field notes & photos</h2>
        <p>Match each number to the pin on the plan.</p>
        {document.levels.every((level) => !levelHasFieldNotes(level)) ? <p>No pinned notes or photos.</p> : null}
        {document.levels.map((level) => (
          <div key={`${level.id}-notes`}>
            {level.notes.map((note) => (
              <article key={note.id} className="note-card">
                <strong>N{note.n}</strong>
                <div>
                  <p>{note.title || "Note"}{note.trade ? ` · ${note.trade}` : ""} · {level.name}</p>
                  {note.body.trim() ? <p>{note.body}</p> : null}
                </div>
              </article>
            ))}
            {level.photos.map((photo) => (
              <article key={photo.id} className="note-card">
                <strong>P{photo.n}</strong>
                <div>
                  <p>{photo.caption.trim() || "Photo"} · {level.name} · camera {photo.rotation}°</p>
                  <div className="print-thumbs">
                    {photo.imageIds.map((imageId) => (
                      <img key={imageId} src={`/api/projects/${project.id}/images/${imageId}`} alt={`P${photo.n}`} />
                    ))}
                  </div>
                </div>
              </article>
            ))}
            {fieldNoteRows(level).filter((row) => row.pin === "Callout" || row.pin.startsWith("H") || row.pin.startsWith("D")).map((row) => (
              <article key={`${level.id}-${row.pin}-${row.title}`} className="note-card">
                <strong>{row.pin}</strong>
                <div>
                  <p>{row.title} · {level.name}</p>
                  {row.details.trim() ? <p>{row.details}</p> : null}
                </div>
              </article>
            ))}
          </div>
        ))}
      </section>
      <footer className="print-foot">
        <p>Thomas Street Construction · Wayland and Grand Rapids</p>
        <p>
          Drawn by {project.updatedByName}. {symbolCount(document)} symbols on {document.levels.length} {document.levels.length === 1 ? "sheet" : "sheets"}.
        </p>
      </footer>
    </article>
  );
}

function scaleLabel(document: PlanDocument): string {
  const square = document.feetPerSquare === 0.5 ? "6 in" : document.feetPerSquare === 1 ? "1 ft" : `${document.feetPerSquare} ft`;
  return `1 square = ${square}, snap ${formatInches(document.snapInches)}`;
}

function symbolCount(document: PlanDocument): number {
  return document.levels.reduce((sum, level) => sum + level.symbols.length + level.openings.length, 0);
}
