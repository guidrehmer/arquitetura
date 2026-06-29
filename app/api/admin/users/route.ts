// app/api/admin/users/route.ts
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateNewUser } from "@/lib/auth/validate";

async function assertAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Não autenticado." };
  const { data: profile } = await supabase
    .from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) {
    return { ok: false as const, status: 403, error: "Acesso negado." };
  }
  return { ok: true as const, userId: user.id };
}

export async function POST(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await req.json().catch(() => ({}));
  const valid = validateNewUser({ email: body.email ?? "", password: body.password ?? "" });
  if (!valid.ok) return Response.json({ error: valid.error }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: body.email, password: body.password, email_confirm: true,
  });
  if (error) {
    const dup = error.message.toLowerCase().includes("already");
    return Response.json(
      { error: dup ? "E-mail já cadastrado." : "Falha ao criar usuário." },
      { status: dup ? 409 : 500 },
    );
  }
  const { error: pErr } = await admin.from("profiles")
    .insert({ id: data.user.id, email: body.email, is_admin: false });
  if (pErr) return Response.json({ error: "Falha ao salvar perfil." }, { status: 500 });

  return Response.json({ id: data.user.id, email: body.email });
}

export async function DELETE(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await req.json().catch(() => ({}));
  if (!body.id) return Response.json({ error: "id ausente." }, { status: 400 });
  if (body.id === guard.userId) {
    return Response.json({ error: "Você não pode remover a si mesmo." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(body.id);
  if (error) return Response.json({ error: "Falha ao remover usuário." }, { status: 500 });
  return Response.json({ ok: true });
}
