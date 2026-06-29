// lib/prompts/index.ts
import { BASE_PROMPT } from "./base";
import { RENDER_PROMPT } from "./render";
import { BRIEFING_PROMPT } from "./briefing";

const MODULE_PROMPTS: Record<string, string> = {
  render: RENDER_PROMPT,
  briefing: BRIEFING_PROMPT,
};

export function systemPromptFor(module: string): string | null {
  const specific = MODULE_PROMPTS[module];
  if (!specific) return null;
  return `${BASE_PROMPT}\n\n${specific}`;
}
