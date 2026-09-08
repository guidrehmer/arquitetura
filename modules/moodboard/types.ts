// modules/moodboard/types.ts
import type { PaletaCor } from "@/lib/parse/palette";

export type MoodboardInput = {
  estilo: string;
  ambiente: string;
  paletaBase: string;
  referencias: string;
  restricoes: string;
};

export type MoodboardResult = {
  paleta: PaletaCor[];
  conceito: string;
  materiais: string[];
  referencias: string[];
  texturas: string[];
  prompt: string;
};
