"use client";

import { useEffect, useRef, useState } from "react";
import { HouseMark } from "@/components/icons";

type GoogleAccounts = {
  id: {
    initialize: (options: { client_id: string; callback: (response: { credential?: string }) => void; auto_select?: boolean }) => void;
    renderButton: (parent: HTMLElement, options: { theme: string; size: string; text: string; width: number; shape: string }) => void;
    prompt: () => void;
    disableAutoSelect: () => void;
  };
};

declare global {
  interface Window {
    google?: { accounts: GoogleAccounts };
  }
}

export function SignInGate() {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [clientId, setClientId] = useState("");
  const [localDev, setLocalDev] = useState(false);
  const [restricted, setRestricted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/config", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as { configured?: boolean; clientId?: string; localDev?: boolean };
        if (cancelled) return;
        const ready = Boolean(body.configured && body.clientId);
        setConfigured(ready);
        setClientId(ready ? body.clientId ?? "" : "");
        setLocalDev(Boolean(body.localDev));
      })
      .catch(() => {
        if (!cancelled) setError("Sign-in could not be loaded. Reload the page.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!clientId || restricted) return;
    let cancelled = false;
    void mountGoogle(clientId, buttonRef, (credential) => {
      void acceptCredential(credential);
    }).catch(() => {
      if (!cancelled) setError("Google sign-in could not be loaded.");
    });
    return () => {
      cancelled = true;
    };
  }, [clientId, restricted]);

  async function acceptCredential(credential: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.status === 403 && body.error === "restricted") {
        setRestricted(true);
        return;
      }
      if (!response.ok) {
        setError(body.error || "Google sign-in could not be verified.");
        return;
      }
      window.location.assign("/");
    } catch {
      setError("Google sign-in could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  function tryAnotherAccount() {
    setRestricted(false);
    setError("");
    window.google?.accounts.id.disableAutoSelect();
  }

  async function continueLocal() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/auth/local-dev", { method: "POST" });
    if (!response.ok) {
      setBusy(false);
      setError("This development server could not open the workspace.");
      return;
    }
    window.location.assign("/");
  }

  return (
    <main className="app gate">
      <header className="topbar">
        <div className="brand">
          <HouseMark />
          <span>
            <strong>Thomas Street Construction</strong>
            <em>Plan Sketch</em>
          </span>
        </div>
      </header>
      <section className="gate-copy">
        {restricted ? (
          <>
            <h1>Access restricted</h1>
            <p>Access restricted — only authorized Thomas Street Construction accounts can sign in.</p>
            <button type="button" className="btn primary" onClick={tryAnotherAccount}>Try another account</button>
          </>
        ) : (
          <>
            <h1>Sign in with Google</h1>
            <p>Plan sketches open only for authorized Thomas Street Construction Google accounts.</p>
            {configured === null && !error ? <p>Loading sign-in…</p> : null}
            {configured === false ? (
              <p className="banner warn">Google sign-in is not configured yet. Add the Google client ID in App Secrets, then reload this page.</p>
            ) : null}
            {configured ? <div ref={buttonRef} className="google-button" /> : null}
            {busy ? <p>Checking that Google account…</p> : null}
            {error ? <p className="banner warn">{error}</p> : null}
            {localDev ? (
              <button type="button" className="btn" disabled={busy} onClick={() => void continueLocal()}>
                Continue on this development server
              </button>
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}

async function mountGoogle(
  clientId: string,
  buttonRef: { current: HTMLDivElement | null },
  onCredential: (credential: string) => void,
) {
  await loadGoogleScript();
  const google = window.google;
  const host = buttonRef.current;
  if (!google || !host) return;
  host.replaceChildren();
  google.accounts.id.initialize({
    client_id: clientId,
    auto_select: false,
    callback: (response) => {
      if (response.credential) onCredential(response.credential);
    },
  });
  google.accounts.id.renderButton(host, {
    theme: "outline",
    size: "large",
    text: "signin_with",
    width: 280,
    shape: "rectangular",
  });
}

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts.id) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>("script[data-google-identity]");
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Google sign-in could not be loaded.")), { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.dataset.googleIdentity = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google sign-in could not be loaded."));
    document.head.appendChild(script);
  });
}
