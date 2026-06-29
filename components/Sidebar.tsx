// components/Sidebar.tsx
"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MODULES } from "@/lib/modules";
import { useApp } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

export function Sidebar() {
  const pathname = usePathname();
  const balance = useApp((s) => s.balance);
  const refresh = useApp((s) => s.refreshBalance);
  useEffect(() => { refresh(); }, [refresh]);

  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setEmail(user.email ?? null);
      const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
      setIsAdmin(Boolean(data?.is_admin));
    });
  }, []);
  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col">
      <h1 className="font-display text-xl text-[var(--accent)] mb-6">Atelier IA</h1>
      <nav className="flex-1 space-y-1">
        {MODULES.map((m) => {
          const href = `/${m.slug}`;
          const active = pathname === href;
          return (
            <Link
              key={m.slug}
              href={m.habilitado ? href : "#"}
              aria-disabled={!m.habilitado}
              className={`block rounded-md px-3 py-2 text-sm ${
                active ? "bg-[var(--surface-2)] text-[var(--accent)]" : "text-[var(--text-muted)]"
              } ${m.habilitado ? "hover:text-[var(--text)]" : "opacity-40 pointer-events-none"}`}
            >
              {m.nome}{!m.habilitado && " · em breve"}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 rounded-md border border-[var(--border)] p-3 text-sm">
        <span className="text-[var(--text-muted)]">Saldo</span>
        <div className="font-display text-lg text-[var(--accent)]">{balance} tokens</div>
      </div>
      <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3 text-sm">
        {isAdmin && (
          <a href="/admin" className="block text-[var(--text-muted)] hover:text-[var(--text)]">
            Gestão de acessos
          </a>
        )}
        {email && <p className="text-xs text-[var(--text-muted)] truncate">{email}</p>}
        <button onClick={logout} className="text-[var(--danger)] hover:underline">Sair</button>
      </div>
    </aside>
  );
}
