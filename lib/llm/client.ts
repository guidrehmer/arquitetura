// lib/llm/client.ts
// Chama o proxy seguro. Lança Error com mensagem pt-BR em falha.
export async function generate(
  module: string,
  input: Record<string, unknown>,
): Promise<string> {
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

  const data = (await res.json()) as { text: string };
  return data.text;
}
