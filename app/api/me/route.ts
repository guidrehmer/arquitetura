// app/api/me/route.ts
import { createClient } from "@/lib/supabase/server";

// Saldo de créditos do usuário logado (fonte de verdade: profiles.credits).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const { data, error } = await supabase
    .from("profiles").select("credits").eq("id", user.id).single();
  if (error || !data) {
    return Response.json({ error: "Serviço indisponível." }, { status: 503 });
  }
  return Response.json({ credits: data.credits });
}
