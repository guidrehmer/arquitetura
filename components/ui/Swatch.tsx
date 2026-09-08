// components/ui/Swatch.tsx
export function Swatch({ hex, nome, uso }: { hex: string; nome: string; uso: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] overflow-hidden">
      <div className="h-16" style={{ backgroundColor: hex }} aria-hidden />
      <div className="p-2 space-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{nome}</span>
          <span className="text-xs text-[var(--text-muted)]">{hex}</span>
        </div>
        <p className="text-xs text-[var(--text-muted)]">{uso}</p>
      </div>
    </div>
  );
}
