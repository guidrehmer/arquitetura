// lib/modules.ts
export const MODULES = [
  { slug: "render", nome: "Render com IA", tokens: 15, habilitado: true },
  { slug: "briefing", nome: "Briefing Inteligente", tokens: 8, habilitado: true },
  { slug: "precificacao", nome: "Precificação por m²", tokens: 6, habilitado: true },
  { slug: "revisao", nome: "Revisão Técnica", tokens: 8, habilitado: true },
  { slug: "moodboard", nome: "Moodboard & Paleta", tokens: 7, habilitado: true },
  { slug: "marketing", nome: "Marketing & Posts", tokens: 6, habilitado: true },
] as const satisfies readonly { slug: string; nome: string; tokens: number; habilitado: boolean }[];

export type ModuleSlug = (typeof MODULES)[number]["slug"];
export type ModuleDef = (typeof MODULES)[number];
export const MODULE_SLUGS: readonly ModuleSlug[] = MODULES.map((m) => m.slug);

export function isModuleSlug(v: unknown): v is ModuleSlug {
  return typeof v === "string" && (MODULE_SLUGS as readonly string[]).includes(v);
}
export function getModule(slug: ModuleSlug): ModuleDef {
  return MODULES.find((m) => m.slug === slug)!; // garantido pelo tipo
}

// Custo por operação. O Render é cobrado em duas etapas (prompt no Claude + imagem no Gemini)
// que somam o custo do módulo; o modo preservar (só imagem) custa RENDER_IMAGE_COST.
export const RENDER_PROMPT_COST = 5;
export const RENDER_IMAGE_COST = 10;
export function generateCost(slug: ModuleSlug): number {
  return slug === "render" ? RENDER_PROMPT_COST : getModule(slug).tokens;
}
