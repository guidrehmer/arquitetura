import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mocka o SDK da Anthropic antes de importar a rota.
const createMock = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMock };
  },
}));

// Mocka o client server do Supabase: getUser retorna o usuário atual de teste,
// rpc simula consume_credits/refund_credits.
let currentUser: { id: string } | null = { id: "user-1" };
const rpcMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    rpc: rpcMock,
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
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: 85, error: null });
    currentUser = { id: "user-1" };
    process.env.ANTHROPIC_API_KEY = "test-key";
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it("retorna 401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("retorna o texto gerado e o saldo em sucesso", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "[PROMPT]\nok" }] });
    const res = await POST(req({ module: "render", input: { ambiente: "sala" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "[PROMPT]\nok", balance: 85 });
    expect(rpcMock).toHaveBeenCalledWith("consume_credits", { p_module: "render", p_cost: 5 });
  });

  it("estorna e responde 502 quando o modelo não devolve texto", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "   " }] });
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(502);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 5 });
  });

  it("cobra o custo do módulo para módulos de texto", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "ok" }] });
    const res = await POST(req({ module: "briefing", input: {} }));
    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith("consume_credits", { p_module: "briefing", p_cost: 8 });
  });

  it("retorna 400 quando o corpo JSON é null (não um objeto)", async () => {
    const res = await POST(req(null));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Corpo inválido.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("retorna 400 para módulo desconhecido sem debitar", async () => {
    const res = await POST(req({ module: "inexistente", input: {} }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Módulo desconhecido.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("retorna 400 quando input não é objeto", async () => {
    const res = await POST(req({ module: "render", input: [1, 2] }));
    expect(res.status).toBe(400);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("retorna 413 para entrada muito longa sem debitar", async () => {
    const res = await POST(req({ module: "render", input: { x: "a".repeat(20_001) } }));
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe("Entrada muito longa.");
    expect(rpcMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("retorna 402 quando o saldo é insuficiente, sem chamar o SDK", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "insufficient_credits" } });
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(402);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("retorna 429 quando a RPC indica rate_limited", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "rate_limited" } });
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(429);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("retorna 503 em erro genérico da RPC", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "db down" } });
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(503);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("retorna 502 e estorna quando o SDK lança erro", async () => {
    createMock.mockRejectedValue(new Error("boom"));
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 5 });
  });

  it("retorna 504 e estorna em timeout do SDK", async () => {
    const err = new Error("timeout");
    err.name = "APIConnectionTimeoutError";
    createMock.mockRejectedValue(err);
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(504);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 5 });
  });
});
