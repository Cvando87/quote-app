import Link from "next/link";
import { HouseMark } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="app gate">
      <header className="topbar">
        <Link href="/" className="brand">
          <HouseMark />
          <span>
            <strong>Thomas Street Construction</strong>
            <em>Plan Sketch</em>
          </span>
        </Link>
      </header>
      <section className="gate-copy">
        <h1>That project is not here</h1>
        <p>
          <Link href="/">Back to start</Link>
        </p>
      </section>
    </main>
  );
}
