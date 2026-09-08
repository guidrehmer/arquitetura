// components/ui/CopyButton.tsx
"use client";
import { useState } from "react";

type Status = "idle" | "copied" | "failed";

const LABEL: Record<Status, string> = {
  idle: "Copiar",
  copied: "Copiado!",
  failed: "Não foi possível copiar",
};

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<Status>("idle");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("copied");
        } catch {
          setStatus("failed");
        }
        setTimeout(() => setStatus("idle"), 1500);
      }}
      className="text-sm text-[var(--accent)] hover:underline"
    >
      {LABEL[status]}
    </button>
  );
}
