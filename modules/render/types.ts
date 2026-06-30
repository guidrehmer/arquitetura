// modules/render/types.ts
import type { AspectRatio } from "@/lib/llm/gemini";

export type RenderInput = {
  ambiente: string;
  estilo: string;
  iluminacao: string;
  formato: "ChatGPT" | "Midjourney" | "Gemini" | "Stable Diffusion";
  detalhes: string;
  aspectRatio: AspectRatio;
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
  imagem?: string;     // data URL pronta para <img src>
};
