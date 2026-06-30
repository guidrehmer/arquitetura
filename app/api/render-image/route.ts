// app/api/render-image/route.ts
import { createClient } from "@/lib/supabase/server";
import { buildGeminiRequest, parseGeminiResponse, type AspectRatio } from "@/lib/llm/gemini";

const ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const prompt: string = body.prompt ?? "";
  if (!prompt.trim()) return Response.json({ error: "Prompt ausente." }, { status: 400 });

  // Limite de tamanho da referência também no servidor (o cliente é burlável).
  // 5 MB binário ≈ 7M caracteres em base64.
  if (typeof body.referenceImage === "string" && body.referenceImage.length > 7_000_000) {
    return Response.json({ error: "Imagem de referência muito grande (máx. 5 MB)." }, { status: 400 });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return Response.json({ error: "Configuração ausente: GOOGLE_API_KEY." }, { status: 500 });
  }

  // aspectRatio validado contra a união (cast cru seria mentira em runtime).
  const ASPECTS: AspectRatio[] = ["16:9", "3:2", "9:16"];
  const aspectRatio: AspectRatio = ASPECTS.includes(body.aspectRatio) ? body.aspectRatio : "16:9";

  const requestBody = buildGeminiRequest({
    prompt,
    aspectRatio,
    referenceImage: body.referenceImage,
    referenceMime: body.referenceMime,
  });

  let resp: Response;
  try {
    resp = await fetch(`${ENDPOINT}?key=${process.env.GOOGLE_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
  } catch {
    return Response.json({ error: "Falha de conexão com o gerador de imagem." }, { status: 502 });
  }

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = (json as { error?: { message?: string } })?.error?.message ?? "";
    const quota = resp.status === 429 || /quota/i.test(msg);
    return Response.json(
      { error: quota ? "Limite de uso atingido. Tente em instantes." : "Falha ao gerar a imagem." },
      { status: resp.status === 429 ? 429 : 502 },
    );
  }

  const parsed = parseGeminiResponse(json);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 502 });
  return Response.json({ image: parsed.image, mimeType: parsed.mimeType });
}
