// lib/parse/palette.ts
// Faz parse de linhas no formato "#RRGGBB | Nome | Uso" (prefixo de marcador é tolerado).
export type PaletaCor = { hex: string; nome: string; uso: string };

export function parsePalette(raw: string): PaletaCor[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .map((line): PaletaCor | null => {
      const m = line.match(/#[0-9a-fA-F]{6}/);
      if (!m) return null;
      const parts = line.split("|").map((p) => p.trim());
      return { hex: m[0], nome: parts[1] ?? "", uso: parts[2] ?? "" };
    })
    .filter((x): x is PaletaCor => x !== null);
}
