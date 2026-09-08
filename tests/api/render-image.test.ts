// tests/api/render-image.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

let currentUser: { id: string } | null = { id: "u1" };
const rpcMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    rpc: rpcMock,
  }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

import { POST } from "@/app/api/render-image/route";

function req(body: unknown) {
  return new Request("http://x/api/render-image", {
    method: "POST", body: JSON.stringify(body),
  });
}

const okGemini = {
  ok: true,
  status: 200,
  json: async () => ({ candidates: [{ content: { parts: [
    { inlineData: { mimeType: "image/png", data: "QUJD" } },
  ] } }] }),
};

describe("POST /api/render-image", () => {
  beforeEach(() => {
    currentUser = { id: "u1" };
    fetchMock.mockReset();
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: 90, error: null });
    process.env.GOOGLE_API_KEY = "k";
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it("401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(req({ prompt: "x", aspectRatio: "16:9" }));
    expect(res.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 quando o corpo JSON é null (não um objeto)", async () => {
    const res = await POST(req(null));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Corpo inválido.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 sem prompt", async () => {
    const res = await POST(req({ aspectRatio: "16:9" }));
    expect(res.status).toBe(400);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 prompt muito longo", async () => {
    const res = await POST(req({ prompt: "a".repeat(4_001), aspectRatio: "16:9" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Prompt muito longo.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 quando a referência excede o limite", async () => {
    const huge = "A".repeat(7_000_001);
    const res = await POST(req({ prompt: "x", aspectRatio: "16:9", referenceImage: huge, referenceMime: "image/png" }));
    expect(res.status).toBe(400);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 mime de referência não suportado", async () => {
    const res = await POST(req({ prompt: "x", referenceImage: "QUJD", referenceMime: "image/gif" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Formato de imagem não suportado.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("400 base64 inválido", async () => {
    const res = await POST(req({ prompt: "x", referenceImage: "data:image/png;base64,QUJD", referenceMime: "image/png" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Imagem de referência inválida.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("402 quando a RPC indica saldo insuficiente, sem chamar o Gemini", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "insufficient_credits" } });
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(402);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("429 quando a RPC indica rate_limited", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "rate_limited" } });
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 com imagem do Gemini e saldo; chave vai no header, não na URL", async () => {
    fetchMock.mockResolvedValue(okGemini);
    const res = await POST(req({ prompt: "sala", aspectRatio: "16:9" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ image: "QUJD", mimeType: "image/png", balance: 90 });
    expect(rpcMock).toHaveBeenCalledWith("consume_credits", { p_module: "render", p_cost: 10 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain("key=");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("k");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("aceita referência válida (png) e a repassa ao Gemini", async () => {
    fetchMock.mockResolvedValue(okGemini);
    const res = await POST(req({ prompt: "sala", referenceImage: "QUJD", referenceMime: "image/webp" }));
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body as string).toContain("image/webp");
  });

  it("504 e estorno em timeout do fetch", async () => {
    const err = new Error("timeout");
    err.name = "TimeoutError";
    fetchMock.mockRejectedValue(err);
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(504);
    expect((await res.json()).error).toBe("Tempo esgotado ao gerar a imagem.");
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 10 });
  });

  it("502 e estorno em falha de rede", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNRESET"));
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(502);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 10 });
  });

  it("502 e estorno quando o Gemini responde erro", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: { message: "x" } }) });
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(502);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 10 });
  });

  it("429 e estorno quando o Gemini responde quota", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 429, json: async () => ({ error: { message: "quota" } }) });
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(429);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 10 });
  });

  it("502 e estorno quando a resposta não traz imagem", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ candidates: [] }) });
    const res = await POST(req({ prompt: "sala" }));
    expect(res.status).toBe(502);
    expect(rpcMock).toHaveBeenCalledWith("refund_credits", { p_cost: 10 });
  });
});
