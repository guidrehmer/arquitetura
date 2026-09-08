// tests/llm/gemini.test.ts
import { describe, it, expect } from "vitest";
import { buildGeminiRequest, parseGeminiResponse } from "@/lib/llm/gemini";
import { buildPreservationInstruction } from "@/lib/llm/gemini";

describe("buildGeminiRequest", () => {
  it("sem referência: parte de texto com aspect ratio embutido", () => {
    const body = buildGeminiRequest({ prompt: "sala minimalista", aspectRatio: "16:9" });
    expect(body.contents[0].parts).toEqual([
      { text: "sala minimalista. Aspect ratio 16:9." },
    ]);
    expect(body.generationConfig.responseModalities).toEqual(["IMAGE", "TEXT"]);
  });

  it("com referência: inclui parte inlineData antes do texto", () => {
    const body = buildGeminiRequest({
      prompt: "cozinha", aspectRatio: "3:2",
      referenceImage: "QUJD", referenceMime: "image/png",
    });
    expect(body.contents[0].parts[0]).toEqual({
      inlineData: { mimeType: "image/png", data: "QUJD" },
    });
    expect(body.contents[0].parts[1]).toEqual({ text: "cozinha. Aspect ratio 3:2." });
  });
});

describe("parseGeminiResponse", () => {
  it("extrai a imagem", () => {
    const json = { candidates: [{ content: { parts: [
      { inlineData: { mimeType: "image/png", data: "QUJD" } },
    ] } }] };
    expect(parseGeminiResponse(json)).toEqual({ ok: true, image: "QUJD", mimeType: "image/png" });
  });

  it("sem imagem (só texto) -> erro", () => {
    const json = { candidates: [{ content: { parts: [{ text: "não posso" }] } }] };
    expect(parseGeminiResponse(json)).toEqual({
      ok: false, error: "A geração não retornou imagem. Ajuste a descrição." });
  });

  it("resposta vazia -> erro", () => {
    expect(parseGeminiResponse({}).ok).toBe(false);
  });
});

describe("buildPreservationInstruction", () => {
  it("sem ajustes nem detalhes contém as diretivas de preservação", () => {
    const out = buildPreservationInstruction();
    expect(out).toContain("DESTE MESMO ambiente");
    expect(out).toContain("NÃO troque materiais");
    expect(out).not.toContain("Ajustes solicitados");
    expect(out).not.toContain("Detalhes:");
  });

  it("inclui os ajustes quando fornecidos", () => {
    const out = buildPreservationInstruction("manter paredes brancas");
    expect(out).toContain("Ajustes solicitados: manter paredes brancas.");
  });

  it("inclui os detalhes quando fornecidos", () => {
    const out = buildPreservationInstruction(undefined, "piso de madeira");
    expect(out).toContain("Detalhes: piso de madeira.");
  });

  it("ignora strings vazias", () => {
    const out = buildPreservationInstruction("   ", "");
    expect(out).not.toContain("Ajustes solicitados");
    expect(out).not.toContain("Detalhes:");
  });
});
