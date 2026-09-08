// app/api/generate/route.ts
import Anthropic from "@anthropic-ai/sdk";
import { systemPromptFor } from "@/lib/prompts";
import { generateCost, isModuleSlug } from "@/lib/modules";
import { consumeCredits, refundCredits } from "@/lib/credits/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 90;

const MAX_INPUT_CHARS = 20_000;

export async function POST(req: Request) {
  // Geração exige sessão (a rota /api/ não é coberta pelo proxy, então se protege).
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }

  // Corpo precisa ser um objeto JSON (um `null` literal passava e quebrava em body.module).
  const body = (await req.json().catch(() => null)) as { module?: unknown; input?: unknown } | null;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "Corpo inválido." }, { status: 400 });
  }

  // systemPromptFor já devolve null para slug inválido ou módulo desabilitado.
  const slug = isModuleSlug(body.module) ? body.module : null;
  const system = slug ? systemPromptFor(slug) : null;
  if (!slug || !system) {
    return Response.json({ error: "Módulo desconhecido." }, { status: 400 });
  }

  const input = body.input ?? {};
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return Response.json({ error: "Entrada inválida." }, { status: 400 });
  }
  const serialized = JSON.stringify(input);
  if (serialized.length > MAX_INPUT_CHARS) {
    return Response.json({ error: "Entrada muito longa." }, { status: 413 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Configuração ausente: ANTHROPIC_API_KEY." },
      { status: 500 },
    );
  }

  // Débito atômico (saldo + rate limit) antes de chamar o provedor.
  const cost = generateCost(slug);
  const consumed = await consumeCredits(supabase, slug, cost);
  if (!consumed.ok) {
    return Response.json({ error: consumed.error }, { status: consumed.status });
  }

  try {
    const client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      timeout: 60_000,
      maxRetries: 1,
    });
    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content: serialized }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    if (!text.trim()) {
      // Resposta sem texto (ex.: só blocos não-textuais ou recusa): não cobrar.
      console.error("[generate]", "EmptyResponse", `module=${slug}`);
      await refundCredits(supabase, cost);
      return Response.json({ error: "Falha ao gerar. Tente novamente." }, { status: 502 });
    }
    return Response.json({ text, balance: consumed.balance });
  } catch (err) {
    // Nunca logar body.input (pode conter dados do cliente do arquiteto).
    const e = err as { name?: string; message?: string } | undefined;
    console.error("[generate]", e?.name ?? "Error", e?.message ?? "");
    await refundCredits(supabase, cost);
    const timeout = e?.name === "APIConnectionTimeoutError";
    return Response.json(
      { error: "Falha ao gerar. Tente novamente." },
      { status: timeout ? 504 : 502 },
    );
  }
}
