// components/Sidebar.tsx
"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MODULES } from "@/lib/modules";
import { useApp } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

export function Sidebar() {
  const pathname = usePathname();
  const balance = useApp((s) => s.balance);
  const refresh = useApp((s) => s.refreshBalance);
  useEffect(() => { refresh(); }, [refresh]);

  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  // Fecha o menu mobile ao trocar de rota (ajuste de estado durante o render,
  // em vez de setState dentro de useEffect — ver react-hooks/set-state-in-effect).
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }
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
    <>
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] p-4 md:hidden">
        <span className="font-display text-lg text-[var(--accent)]">Atelier IA</span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="sidebar-nav"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[var(--text)]"
        >
          {open ? "✕" : "☰"}
        </button>
      </div>

      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      <aside
        id="sidebar-nav"
        className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-64 shrink-0
          flex-col border-r border-[var(--border)] bg-[var(--surface)] p-4
          md:static md:flex md:inset-auto`}
      >
        <h1 className="mb-6 hidden font-display text-xl text-[var(--accent)] md:block">Atelier IA</h1>
        <nav className="flex-1 space-y-1">
          {MODULES.map((m) => {
            const href = `/${m.slug}`;
            const active = pathname === href;
            if (!m.habilitado) {
              return (
                <span
                  key={m.slug}
                  aria-disabled="true"
                  className="block rounded-md px-3 py-2 text-sm text-[var(--text-muted)] opacity-40"
                >
                  {m.nome} · em breve
                </span>
              );
            }
            return (
              <Link
                key={m.slug}
                href={href}
                className={`block rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-[var(--surface-2)] text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {m.nome}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-md border border-[var(--border)] p-3 text-sm">
          <span className="text-[var(--text-muted)]">Saldo</span>
          <div className="font-display text-lg text-[var(--accent)]">{balance ?? "—"} tokens</div>
        </div>
        <div className="mt-4 space-y-1 border-t border-[var(--border)] pt-3 text-sm">
          {isAdmin && (
            <a
              href="/admin"
              className="flex min-h-[44px] items-center text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Gestão de acessos
            </a>
          )}
          {email && <p className="text-xs text-[var(--text-muted)] truncate">{email}</p>}
          <Button type="button" variant="danger" onClick={logout} className="justify-start px-0 text-sm">
            Sair
          </Button>
        </div>
      </aside>
    </>
  );
}
