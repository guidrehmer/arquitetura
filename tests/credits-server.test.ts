import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { consumeCredits, refundCredits, type SupabaseRpc } from "@/lib/credits/server";

function client(result: { data: unknown; error: { message: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(result);
  return { supabase: { rpc } as SupabaseRpc, rpc };
}

describe("consumeCredits", () => {
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("chama a RPC consume_credits e devolve o saldo", async () => {
    const { supabase, rpc } = client({ data: 85, error: null });
    const r = await consumeCredits(supabase, "render", 5);
    expect(rpc).toHaveBeenCalledWith("consume_credits", { p_module: "render", p_cost: 5 });
    expect(r).toEqual({ ok: true, balance: 85 });
  });

  it("insufficient_credits → 402", async () => {
    const { supabase } = client({ data: null, error: { message: "P0001: insufficient_credits" } });
    const r = await consumeCredits(supabase, "render", 5);
    expect(r).toEqual({ ok: false, status: 402, error: "Saldo de tokens insuficiente." });
  });

  it("rate_limited → 429", async () => {
    const { supabase } = client({ data: null, error: { message: "rate_limited" } });
    const r = await consumeCredits(supabase, "render", 5);
    expect(r).toEqual({
      ok: false, status: 429, error: "Muitas gerações em pouco tempo. Aguarde um minuto.",
    });
  });

  it("erro genérico → 503 (fail-closed) e loga", async () => {
    const { supabase } = client({ data: null, error: { message: "connection refused" } });
    const r = await consumeCredits(supabase, "render", 5);
    expect(r).toEqual({ ok: false, status: 503, error: "Serviço de créditos indisponível." });
    expect(console.error).toHaveBeenCalledWith("[credits]", "connection refused");
  });

  it("data não numérico → 503", async () => {
    const { supabase } = client({ data: "abc", error: null });
    const r = await consumeCredits(supabase, "render", 5);
    expect(r).toMatchObject({ ok: false, status: 503 });
  });
});

describe("refundCredits", () => {
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("chama refund_credits", async () => {
    const { supabase, rpc } = client({ data: 90, error: null });
    await refundCredits(supabase, 5);
    expect(rpc).toHaveBeenCalledWith("refund_credits", { p_cost: 5 });
  });

  it("não lança quando a RPC retorna erro", async () => {
    const { supabase } = client({ data: null, error: { message: "boom" } });
    await expect(refundCredits(supabase, 5)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("não lança quando a RPC rejeita", async () => {
    const rpc = vi.fn().mockRejectedValue(new Error("net"));
    await expect(refundCredits({ rpc } as SupabaseRpc, 5)).resolves.toBeUndefined();
  });
});
