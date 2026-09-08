// lib/credits/server.ts
// Débito/estorno de créditos no servidor via RPC atômica (consume_credits / refund_credits).
// Fail-closed: qualquer erro não mapeado bloqueia a geração (503).

export type SupabaseRpc = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export type ConsumeResult =
  | { ok: true; balance: number }
  | { ok: false; status: 402 | 429 | 503; error: string };

const UNAVAILABLE: ConsumeResult = {
  ok: false, status: 503, error: "Serviço de créditos indisponível.",
};

export async function consumeCredits(
  supabase: SupabaseRpc,
  module: string,
  cost: number,
): Promise<ConsumeResult> {
  let data: unknown;
  let error: { message: string } | null;
  try {
    ({ data, error } = await supabase.rpc("consume_credits", { p_module: module, p_cost: cost }));
  } catch (e) {
    console.error("[credits]", e instanceof Error ? e.message : String(e));
    return UNAVAILABLE;
  }

  if (error) {
    if (error.message.includes("insufficient_credits")) {
      return { ok: false, status: 402, error: "Saldo de tokens insuficiente." };
    }
    if (error.message.includes("rate_limited")) {
      return { ok: false, status: 429, error: "Muitas gerações em pouco tempo. Aguarde um minuto." };
    }
    console.error("[credits]", error.message);
    return UNAVAILABLE;
  }

  const balance = Number(data);
  if (typeof data !== "number" || !Number.isFinite(balance)) {
    console.error("[credits]", `resposta inesperada da RPC: ${JSON.stringify(data)}`);
    return UNAVAILABLE;
  }
  return { ok: true, balance };
}

// Best-effort: loga e nunca lança (o erro ao usuário é o do provedor, não o do estorno).
export async function refundCredits(supabase: SupabaseRpc, cost: number): Promise<void> {
  try {
    const { error } = await supabase.rpc("refund_credits", { p_cost: cost });
    if (error) console.error("[credits] refund", error.message);
  } catch (e) {
    console.error("[credits] refund", e instanceof Error ? e.message : String(e));
  }
}
