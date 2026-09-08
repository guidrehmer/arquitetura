import { describe, it, expect, vi, afterEach } from "vitest";
import { generate } from "@/lib/llm/client";

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: async () => body } as unknown as Response;
}

describe("generate (client)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("retorna text e balance em sucesso", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ text: "[PROMPT]\nok", balance: 42 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generate("render", { a: 1 })).resolves.toEqual({ text: "[PROMPT]\nok", balance: 42 });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/generate",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ module: "render", input: { a: 1 } }) }),
    );
  });

  it("omite balance quando não é número", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ text: "ok", balance: "10" })));
    await expect(generate("render", {})).resolves.toEqual({ text: "ok" });
  });

  it("lança erro quando a resposta não tem text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ foo: 1 })));
    await expect(generate("render", {})).rejects.toThrow("Resposta inválida do servidor.");
  });

  it("propaga a mensagem de erro do servidor quando !ok", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "X" }, false)));
    await expect(generate("render", {})).rejects.toThrow("X");
  });

  it("usa mensagem padrão quando !ok sem error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => { throw new Error("bad"); } }));
    await expect(generate("render", {})).rejects.toThrow("Falha ao gerar. Tente novamente.");
  });

  it("lança mensagem de sem conexão quando fetch rejeita", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
    await expect(generate("render", {})).rejects.toThrow("Sem conexão. Verifique sua internet e tente novamente.");
  });
});
