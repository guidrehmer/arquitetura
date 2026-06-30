// tests/llm/gemini.test.ts
import { describe, it, expect } from "vitest";
import { buildGeminiRequest, parseGeminiResponse } from "@/lib/llm/gemini";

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
