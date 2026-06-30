// lib/llm/gemini.ts
export type AspectRatio = "16:9" | "3:2" | "9:16";

export type GeminiRequestInput = {
  prompt: string;
  aspectRatio: AspectRatio;
  referenceImage?: string; // base64 sem prefixo data:
  referenceMime?: string;
};

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export function buildGeminiRequest(input: GeminiRequestInput) {
  const parts: Part[] = [];
  if (input.referenceImage) {
    parts.push({
      inlineData: {
        mimeType: input.referenceMime ?? "image/png",
        data: input.referenceImage,
      },
    });
  }
  parts.push({ text: `${input.prompt}. Aspect ratio ${input.aspectRatio}.` });
  return {
    contents: [{ parts }],
    generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
  };
}

export type ParseResult =
  | { ok: true; image: string; mimeType: string }
  | { ok: false; error: string };

export function parseGeminiResponse(json: unknown): ParseResult {
  const parts =
    (json as { candidates?: { content?: { parts?: unknown[] } }[] })
      ?.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts as { inlineData?: { data: string; mimeType: string } }[]) {
    if (p.inlineData) {
      return { ok: true, image: p.inlineData.data, mimeType: p.inlineData.mimeType };
    }
  }
  return { ok: false, error: "A geração não retornou imagem. Ajuste a descrição." };
}
