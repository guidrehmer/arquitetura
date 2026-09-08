// app/api/render-image/route.ts
import { createClient } from "@/lib/supabase/server";
import { buildGeminiRequest, parseGeminiResponse, type AspectRatio } from "@/lib/llm/gemini";
import { RENDER_IMAGE_COST } from "@/lib/modules";
import { consumeCredits, refundCredits } from "@/lib/credits/server";

export const maxDuration = 90;

const ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent";

const MAX_PROMPT_CHARS = 4_000;
// 5 MB binário ≈ 7M caracteres em base64.
const MAX_REFERENCE_CHARS = 7_000_000;
const REFERENCE_MIMES = ["image/png", "image/jpeg", "image/webp"] as const;
const BASE64_RE = /^[A-Za-z0-9+/]+=*$/;
const ASPECTS: AspectRatio[] = ["16:9", "3:2", "9:16"];
const FETCH_TIMEOUT_MS = 90_000;

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  // Corpo precisa ser um objeto JSON (um `null` literal passava e quebrava em body.prompt).
  const body = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "Corpo inválido." }, { status: 400 });
  }
  const prompt: string = typeof body.prompt === "string" ? body.prompt : "";
  if (!prompt.trim()) return Response.json({ error: "Prompt ausente." }, { status: 400 });
  if (prompt.length > MAX_PROMPT_CHARS) {
    return Response.json({ error: "Prompt muito longo." }, { status: 400 });
  }

  // Validação da referência também no servidor (o cliente é burlável).
  let referenceImage: string | undefined;
  let referenceMime: string | undefined;
  if (body.referenceImage !== undefined && body.referenceImage !== null && body.referenceImage !== "") {
    if (typeof body.referenceImage !== "string") {
      return Response.json({ error: "Imagem de referência inválida." }, { status: 400 });
    }
    if (body.referenceImage.length > MAX_REFERENCE_CHARS) {
      return Response.json({ error: "Imagem de referência muito grande (máx. 5 MB)." }, { status: 400 });
    }
    if (!(REFERENCE_MIMES as readonly string[]).includes(body.referenceMime)) {
      return Response.json({ error: "Formato de imagem não suportado." }, { status: 400 });
    }
    if (!BASE64_RE.test(body.referenceImage)) {
      return Response.json({ error: "Imagem de referência inválida." }, { status: 400 });
    }
    referenceImage = body.referenceImage;
    referenceMime = body.referenceMime;
  }

  // aspectRatio validado contra a união (cast cru seria mentira em runtime).
  const aspectRatio: AspectRatio = ASPECTS.includes(body.aspectRatio) ? body.aspectRatio : "16:9";

  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Configuração ausente: GOOGLE_API_KEY." }, { status: 500 });
  }

  // Débito atômico (saldo + rate limit) antes de chamar o provedor.
  const consumed = await consumeCredits(supabase, "render", RENDER_IMAGE_COST);
  if (!consumed.ok) {
    return Response.json({ error: consumed.error }, { status: consumed.status });
  }

  const requestBody = buildGeminiRequest({ prompt, aspectRatio, referenceImage, referenceMime });

  let resp: Response;
  try {
    resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const e = err as { name?: string; message?: string } | undefined;
    console.error("[render-image]", e?.name ?? "Error", e?.message ?? "");
    await refundCredits(supabase, RENDER_IMAGE_COST);
    if (e?.name === "TimeoutError") {
      return Response.json({ error: "Tempo esgotado ao gerar a imagem." }, { status: 504 });
    }
    return Response.json({ error: "Falha de conexão com o gerador de imagem." }, { status: 502 });
  }

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = (json as { error?: { message?: string } })?.error?.message ?? "";
    const quota = resp.status === 429 || /quota/i.test(msg);
    console.error("[render-image]", `gemini ${resp.status}`, msg);
    await refundCredits(supabase, RENDER_IMAGE_COST);
    return Response.json(
      { error: quota ? "Limite de uso atingido. Tente em instantes." : "Falha ao gerar a imagem." },
      { status: resp.status === 429 ? 429 : 502 },
    );
  }

  const parsed = parseGeminiResponse(json);
  if (!parsed.ok) {
    await refundCredits(supabase, RENDER_IMAGE_COST);
    return Response.json({ error: parsed.error }, { status: 502 });
  }
  return Response.json({ image: parsed.image, mimeType: parsed.mimeType, balance: consumed.balance });
}
