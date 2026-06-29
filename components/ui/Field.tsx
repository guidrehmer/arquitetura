// components/ui/Field.tsx
import { ReactNode } from "react";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-[var(--text-muted)]">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] " +
  "px-3 py-2 text-[var(--text)] focus:border-[var(--accent)] outline-none";
