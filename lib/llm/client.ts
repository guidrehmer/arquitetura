// lib/llm/client.ts
// Chama o proxy seguro. Lança Error com mensagem pt-BR em falha.
import type { ModuleSlug } from "@/lib/modules";

export type GenerateResponse = { text: string; balance?: number };

export async function generate(
  module: ModuleSlug,
  input: Record<string, unknown>,
): Promise<GenerateResponse> {
  let res: Response;
  try {
    res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module, input }),
    });
  } catch {
    throw new Error("Sem conexão. Verifique sua internet e tente novamente.");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Falha ao gerar. Tente novamente.");
  }

  const data = (await res.json().catch(() => null)) as
    | { text?: unknown; balance?: unknown }
    | null;
  if (!data || typeof data.text !== "string") {
    throw new Error("Resposta inválida do servidor.");
  }
  const out: GenerateResponse = { text: data.text };
  if (typeof data.balance === "number") out.balance = data.balance;
  return out;
}
