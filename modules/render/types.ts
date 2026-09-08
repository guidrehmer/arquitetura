// modules/render/types.ts
import type { AspectRatio } from "@/lib/llm/gemini";

export type RenderInput = {
  ambiente: string;
  estilo: string;
  iluminacao: string;
  formato: "ChatGPT" | "Midjourney" | "Gemini" | "Stable Diffusion";
  detalhes: string;
  aspectRatio: AspectRatio;
  ajustes?: string;
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
  imagem?: string;
};
