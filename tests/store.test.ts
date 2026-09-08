import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useApp } from "@/lib/store";

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: async () => body } as unknown as Response;
}

describe("useApp (saldo)", () => {
  beforeEach(() => useApp.setState({ balance: null }));
  afterEach(() => vi.unstubAllGlobals());

  it("refreshBalance lê credits de /api/me", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ credits: 42 }));
    vi.stubGlobal("fetch", fetchMock);
    await useApp.getState().refreshBalance();
    expect(fetchMock).toHaveBeenCalledWith("/api/me");
    expect(useApp.getState().balance).toBe(42);
  });

  it("refreshBalance mantém o valor atual quando o fetch falha", async () => {
    useApp.setState({ balance: 10 });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await useApp.getState().refreshBalance();
    expect(useApp.getState().balance).toBe(10);
  });

  it("refreshBalance mantém o valor atual em resposta não-ok", async () => {
    useApp.setState({ balance: 10 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "x" }, false)));
    await useApp.getState().refreshBalance();
    expect(useApp.getState().balance).toBe(10);
  });

  it("setBalance define o saldo", () => {
    useApp.getState().setBalance(7);
    expect(useApp.getState().balance).toBe(7);
  });
});
