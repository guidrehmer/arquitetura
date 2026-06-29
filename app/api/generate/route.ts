// app/api/generate/route.ts
import Anthropic from "@anthropic-ai/sdk";
import { systemPromptFor } from "@/lib/prompts";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  // Geração exige sessão (a rota /api/ não é coberta pelo proxy, então se protege).
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }

  let body: { module?: string; input?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const system = body.module ? systemPromptFor(body.module) : null;
  if (!system) {
    return Response.json({ error: "Módulo desconhecido." }, { status: 400 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Configuração ausente: ANTHROPIC_API_KEY." },
      { status: 500 },
    );
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [
        { role: "user", content: JSON.stringify(body.input ?? {}) },
      ],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return Response.json({ text });
  } catch {
    return Response.json(
      { error: "Falha ao gerar. Tente novamente." },
      { status: 500 },
    );
  }
}
