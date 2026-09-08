// app/api/admin/users/route.ts
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateNewUser } from "@/lib/auth/validate";

const INITIAL_CREDITS = 100;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Corpo JSON como objeto; qualquer outra coisa (inválido, null, array) vira {} e cai na validação.
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => null);
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>) : {};
}

async function assertAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Não autenticado." };
  const { data: profile, error } = await supabase
    .from("profiles").select("is_admin").eq("id", user.id).single();
  if (error) return { ok: false as const, status: 503, error: "Serviço indisponível." };
  if (!profile?.is_admin) {
    return { ok: false as const, status: 403, error: "Acesso negado." };
  }
  return { ok: true as const, userId: user.id };
}

export async function POST(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await readBody(req);
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const valid = validateNewUser({ email, password });
  if (!valid.ok) return Response.json({ error: valid.error }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
  });
  if (error) {
    const dup = error.message.toLowerCase().includes("already");
    return Response.json(
      { error: dup ? "E-mail já cadastrado." : "Falha ao criar usuário." },
      { status: dup ? 409 : 500 },
    );
  }
  const { error: pErr } = await admin.from("profiles").insert({
    id: data.user.id, email, is_admin: false, credits: INITIAL_CREDITS,
  });
  if (pErr) {
    // Rollback: sem perfil o usuário ficaria órfão (sem saldo, sem RLS coerente).
    await admin.auth.admin.deleteUser(data.user.id);
    return Response.json({ error: "Falha ao salvar perfil." }, { status: 500 });
  }

  return Response.json({ id: data.user.id, email, credits: INITIAL_CREDITS });
}

export async function DELETE(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await readBody(req);
  if (typeof body.id !== "string" || !UUID_RE.test(body.id)) {
    return Response.json({ error: "id inválido." }, { status: 400 });
  }
  if (body.id === guard.userId) {
    return Response.json({ error: "Você não pode remover a si mesmo." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data: target, error: tErr } = await admin
    .from("profiles").select("is_admin").eq("id", body.id).maybeSingle();
  if (tErr) return Response.json({ error: "Serviço indisponível." }, { status: 503 });
  if (target?.is_admin) {
    return Response.json({ error: "Não é possível remover um administrador." }, { status: 403 });
  }
  const { error } = await admin.auth.admin.deleteUser(body.id);
  if (error) return Response.json({ error: "Falha ao remover usuário." }, { status: 500 });
  return Response.json({ ok: true });
}
