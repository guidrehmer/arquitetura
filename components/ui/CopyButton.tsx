// components/ui/CopyButton.tsx
"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-sm text-[var(--accent)] hover:underline"
    >
      {copied ? "Copiado!" : "Copiar"}
    </button>
  );
}
