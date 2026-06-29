// lib/parse/blocks.ts
// Faz parse de texto no formato "[TAG]\nconteúdo\n[OUTRA_TAG]\n..."
// Retorna um mapa { TAG: conteúdo }. Tags são [A-Z_]+.
export function parseBlocks(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const regex = /\[([A-Z_]+)\]([\s\S]*?)(?=\n?\[[A-Z_]+\]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    result[m[1]] = m[2].trim();
  }
  return result;
}
