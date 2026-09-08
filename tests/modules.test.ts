import { describe, it, expect } from "vitest";
import { MODULE_SLUGS, generateCost, getModule, isModuleSlug } from "@/lib/modules";

describe("lib/modules", () => {
  it("isModuleSlug aceita slugs conhecidos", () => {
    expect(isModuleSlug("render")).toBe(true);
  });

  it("isModuleSlug rejeita valores desconhecidos ou não-string", () => {
    expect(isModuleSlug("x")).toBe(false);
    expect(isModuleSlug(3)).toBe(false);
  });

  it("generateCost cobra RENDER_PROMPT_COST no render e tokens do módulo nos demais", () => {
    expect(generateCost("render")).toBe(5);
    expect(generateCost("briefing")).toBe(8);
  });

  it("getModule retorna a definição do módulo", () => {
    expect(getModule("moodboard").tokens).toBe(7);
  });

  it("MODULE_SLUGS lista os 6 módulos", () => {
    expect(MODULE_SLUGS.length).toBe(6);
  });
});
