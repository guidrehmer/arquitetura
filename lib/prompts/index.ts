// lib/prompts/index.ts
import { BASE_PROMPT } from "./base";
import { RENDER_PROMPT } from "./render";
import { BRIEFING_PROMPT } from "./briefing";
import { PRECIFICACAO_PROMPT } from "./precificacao";
import { REVISAO_PROMPT } from "./revisao";
import { MOODBOARD_PROMPT } from "./moodboard";
import { MARKETING_PROMPT } from "./marketing";

const MODULE_PROMPTS: Record<string, string> = {
  render: RENDER_PROMPT,
  briefing: BRIEFING_PROMPT,
  precificacao: PRECIFICACAO_PROMPT,
  revisao: REVISAO_PROMPT,
  moodboard: MOODBOARD_PROMPT,
  marketing: MARKETING_PROMPT,
};

export function systemPromptFor(module: string): string | null {
  const specific = MODULE_PROMPTS[module];
  if (!specific) return null;
  return `${BASE_PROMPT}\n\n${specific}`;
}
