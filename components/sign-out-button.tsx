"use client";

type GoogleAccounts = { id: { disableAutoSelect: () => void } };

export function SignOutButton({ className = "btn" }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        void fetch("/api/auth/logout", { method: "POST" }).finally(() => {
          (window as Window & { google?: { accounts: GoogleAccounts } }).google?.accounts.id.disableAutoSelect();
          window.location.assign("/");
        });
      }}
    >
      Sign out
    </button>
  );
}
