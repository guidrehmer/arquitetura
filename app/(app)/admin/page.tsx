// app/(app)/admin/page.tsx
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/guards";
import { AdminPanel } from "./AdminPanel";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("id, is_admin").eq("id", user.id).single()
    : { data: null };

  const check = requireAdmin(
    user ? { id: user.id, email: user.email ?? "" } : null,
    profile ?? null,
  );
  if (!check.ok) redirect(check.redirect);

  const { data: users } = await supabase
    .from("profiles").select("id, email, is_admin").order("created_at");

  return <AdminPanel initialUsers={users ?? []} />;
}
