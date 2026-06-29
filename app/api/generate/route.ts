// app/api/generate/route.ts
import Anthropic from "@anthropic-ai/sdk";
import { systemPromptFor } from "@/lib/prompts";

export async function POST(req: Request) {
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
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("");
    return Response.json({ text });
  } catch {
    return Response.json(
      { error: "Falha ao gerar. Tente novamente." },
      { status: 500 },
    );
  }
}
