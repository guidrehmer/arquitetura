// lib/modules.ts
export type ModuleDef = {
  slug: string;
  nome: string;
  tokens: number;        // custo por geração
  habilitado: boolean;
};

export const MODULES: ModuleDef[] = [
  { slug: "render", nome: "Render com IA", tokens: 5, habilitado: true },
  { slug: "briefing", nome: "Briefing Inteligente", tokens: 8, habilitado: false },
  { slug: "precificacao", nome: "Precificação por m²", tokens: 6, habilitado: false },
  { slug: "revisao", nome: "Revisão Técnica", tokens: 8, habilitado: false },
  { slug: "moodboard", nome: "Moodboard & Paleta", tokens: 7, habilitado: false },
  { slug: "marketing", nome: "Marketing & Posts", tokens: 6, habilitado: false },
];

export const getModule = (slug: string) =>
  MODULES.find((m) => m.slug === slug);
