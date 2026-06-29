// modules/render/types.ts
export type RenderInput = {
  ambiente: string;
  estilo: string;
  iluminacao: string;
  formato: "ChatGPT" | "Midjourney" | "Gemini" | "Stable Diffusion";
  detalhes: string;
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
};
