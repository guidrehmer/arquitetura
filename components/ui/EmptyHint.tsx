// components/ui/EmptyHint.tsx
import { ReactNode } from "react";

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[var(--text-muted)]">{children}</p>;
}
