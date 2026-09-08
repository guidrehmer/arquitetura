import { describe, it, expect } from "vitest";
import { parseBlocks, missingBlocks } from "@/lib/parse/blocks";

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

  it("ignora tags em minúsculas", () => {
    expect(parseBlocks("[prompt]\nabc")).toEqual({});
  });

  it("tolera tag envolta em negrito markdown", () => {
    expect(parseBlocks("**[PROMPT]**\nabc")).toEqual({ PROMPT: "abc" });
  });

  it("não abre bloco para colchetes no meio de uma linha (com allowlist)", () => {
    const raw = "[BRIEFING]\nVer norma [NBR] e [ABNT_9050] aqui\n[PERGUNTAS]\n- a";
    expect(parseBlocks(raw, ["BRIEFING", "PERGUNTAS"])).toEqual({
      BRIEFING: "Ver norma [NBR] e [ABNT_9050] aqui",
      PERGUNTAS: "- a",
    });
  });

  it("não abre bloco para colchetes no meio de uma linha (sem allowlist)", () => {
    const raw = "[BRIEFING]\nVer norma [NBR] e [ABNT_9050] aqui\n[PERGUNTAS]\n- a";
    expect(parseBlocks(raw)).toEqual({
      BRIEFING: "Ver norma [NBR] e [ABNT_9050] aqui",
      PERGUNTAS: "- a",
    });
  });

  it("concatena conteúdo de tag repetida", () => {
    expect(parseBlocks("[X]\nfoo\n[X]\nbar")).toEqual({ X: "foo\nbar" });
  });

  it("trata tag fora da allowlist como conteúdo", () => {
    expect(parseBlocks("[A]\nfoo\n[B]\nbar", ["A"])).toEqual({ A: "foo\n[B]\nbar" });
  });

  it("remove fences markdown soltas do início/fim do bloco", () => {
    expect(parseBlocks("[PROMPT]\n```\ntexto\n```")).toEqual({ PROMPT: "texto" });
    expect(parseBlocks("[PROMPT]\n```text\ntexto\n```\n[B]\nx")).toEqual({ PROMPT: "texto", B: "x" });
  });

  it("descarta conteúdo antes da primeira tag", () => {
    expect(parseBlocks("intro\n[A]\nx")).toEqual({ A: "x" });
  });
});

describe("missingBlocks", () => {
  it("retorna tags ausentes ou vazias", () => {
    expect(missingBlocks({ A: "x", B: "  " }, ["A", "B", "C"])).toEqual(["B", "C"]);
  });
});
