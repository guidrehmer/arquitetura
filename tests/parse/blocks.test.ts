import { describe, it, expect } from "vitest";
import { parseBlocks } from "@/lib/parse/blocks";

describe("parseBlocks", () => {
  it("extrai blocos rotulados em maiúsculas", () => {
    const raw = "[PROMPT]\nUm render fotorrealista\n[VARIACOES]\n- A\n- B";
    expect(parseBlocks(raw)).toEqual({
      PROMPT: "Um render fotorrealista",
      VARIACOES: "- A\n- B",
    });
  });

  it("retorna objeto vazio quando não há blocos", () => {
    expect(parseBlocks("texto solto")).toEqual({});
  });

  it("faz trim do conteúdo de cada bloco", () => {
    const raw = "[PROMPT]   olá   ";
    expect(parseBlocks(raw)).toEqual({ PROMPT: "olá" });
  });
});
