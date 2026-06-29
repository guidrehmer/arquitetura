import { describe, it, expect, vi, beforeEach } from "vitest";

// Mocka o SDK da Anthropic antes de importar a rota.
const createMock = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMock };
  },
}));

// Mocka o client server do Supabase: getUser retorna o usuário atual de teste.
let currentUser: { id: string } | null = { id: "user-1" };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
  }),
}));

import { POST } from "@/app/api/generate/route";

function req(body: unknown) {
  return new Request("http://x/api/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("POST /api/generate", () => {
  beforeEach(() => {
    createMock.mockReset();
    currentUser = { id: "user-1" };
    process.env.ANTHROPIC_API_KEY = "test-key";
  });

  it("retorna 401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(401);
  });

  it("retorna o texto gerado em sucesso", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "[PROMPT]\nok" }] });
    const res = await POST(req({ module: "render", input: { ambiente: "sala" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "[PROMPT]\nok" });
  });

  it("retorna 400 para módulo desconhecido", async () => {
    const res = await POST(req({ module: "inexistente", input: {} }));
    expect(res.status).toBe(400);
  });

  it("retorna 500 quando o SDK lança erro", async () => {
    createMock.mockRejectedValue(new Error("boom"));
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBeTruthy();
  });
});
