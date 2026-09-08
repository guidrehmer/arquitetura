// lib/parse/blocks.ts
// Faz parse de texto no formato "[TAG]\nconteúdo\n[OUTRA_TAG]\n..."
// Retorna um mapa { TAG: conteúdo }. Tags são [A-Z_]+ e só abrem bloco no início de uma
// linha (tolerando negrito markdown e espaços: "**[TAG]**"); texto após a tag na mesma linha
// vira a primeira linha do bloco. Colchetes no meio de uma linha não abrem bloco. Quando
// `tags` é fornecido, apenas tags dessa lista abrem bloco; as demais são tratadas como conteúdo.
const TAG_LINE = /^\s*\**\s*\[([A-Z_]+)\]\s*\**\s*(.*)$/;
const FENCE_LINE = /^\s*```[^`]*$/;

function stripFences(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && (FENCE_LINE.test(lines[start]) || lines[start].trim() === "")) start++;
  while (end > start && (FENCE_LINE.test(lines[end - 1]) || lines[end - 1].trim() === "")) end--;
  return lines.slice(start, end);
}

export function parseBlocks(raw: string, tags?: readonly string[]): Record<string, string> {
  const buffers: Record<string, string[][]> = {};
  let current: string[] | null = null;

  for (const line of raw.split("\n")) {
    const m = TAG_LINE.exec(line);
    const tag = m?.[1];
    if (tag && (!tags || tags.includes(tag))) {
      current = [];
      (buffers[tag] ??= []).push(current);
      const rest = m[2].trim();
      if (rest) current.push(rest);
      continue;
    }
    if (current) current.push(line);
  }

  const result: Record<string, string> = {};
  for (const [tag, chunks] of Object.entries(buffers)) {
    result[tag] = chunks
      .map((lines) => stripFences(lines).join("\n").trim())
      .filter(Boolean)
      .join("\n");
  }
  return result;
}

// Tags obrigatórias ausentes ou vazias (após trim) no resultado de parseBlocks.
export function missingBlocks(blocks: Record<string, string>, required: readonly string[]): string[] {
  return required.filter((tag) => !blocks[tag]?.trim());
}
