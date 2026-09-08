import { describe, it, expect, vi } from "vitest";
import { BASE_PROMPT } from "@/lib/prompts/base";

vi.mock("@/lib/modules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/modules")>();
  return {
    ...actual,
    getModule: (slug: string) => {
      const m = actual.getModule(slug as (typeof actual.MODULE_SLUGS)[number]);
      return slug === "marketing" ? { ...m, habilitado: false } : m;
    },
  };
});

import { systemPromptFor } from "@/lib/prompts";

describe("systemPromptFor", () => {
  it("retorna BASE_PROMPT + prompt específico para slug válido", () => {
    const p = systemPromptFor("render");
    expect(p).not.toBeNull();
    expect(p).toContain(BASE_PROMPT);
    expect(p!.length).toBeGreaterThan(BASE_PROMPT.length);
  });

  it("retorna null para slug inválido", () => {
    expect(systemPromptFor("inexistente")).toBeNull();
  });

  it("retorna null para módulo desabilitado", () => {
    expect(systemPromptFor("marketing")).toBeNull();
  });
});
