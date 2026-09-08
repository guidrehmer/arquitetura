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

export const PRESERVATION_PREAMBLE =
  "Gere um render fotorrealista DESTE MESMO ambiente. Preserve fielmente o ângulo " +
  "de câmera, o enquadramento, a geometria, o layout, as proporções, os materiais e " +
  "cores existentes (por exemplo, paredes de tijolo branco pintado), os móveis e suas " +
  "posições, e textos/letreiros visíveis. NÃO troque materiais, NÃO adicione nem " +
  "remova elementos. Apenas eleve o realismo: qualidade de texturas, iluminação " +
  "natural coerente, sombras suaves e acabamento fotográfico.";

export function buildPreservationInstruction(ajustes?: string, detalhes?: string): string {
  let out = PRESERVATION_PREAMBLE;
  if (ajustes && ajustes.trim()) out += `\n\nAjustes solicitados: ${ajustes.trim()}.`;
  if (detalhes && detalhes.trim()) out += `\n\nDetalhes: ${detalhes.trim()}.`;
  return out;
}
