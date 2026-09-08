// scripts/seed-superadmin.ts
// Cria (idempotente) o superadmin a partir de SUPERADMIN_EMAIL/SUPERADMIN_PASSWORD.
// Execução: carregue as envs e rode com tsx. Ver package.json (script seed:admin).
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const email = process.env.SUPERADMIN_EMAIL!;
  const password = process.env.SUPERADMIN_PASSWORD!;
  if (!url || !serviceKey || !email || !password) {
    throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPERADMIN_EMAIL e SUPERADMIN_PASSWORD.");
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
  });

  let userId = data?.user?.id;
  if (error) {
    if (!error.message.toLowerCase().includes("already")) throw error;
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = list.users.find((u) => u.email === email)?.id;
  }
  if (!userId) throw new Error("Não foi possível determinar o id do superadmin.");

  const { error: pErr } = await admin.from("profiles")
    .upsert({ id: userId, email, is_admin: true });
  if (pErr) throw pErr;

  console.log(`Superadmin pronto: ${email}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
