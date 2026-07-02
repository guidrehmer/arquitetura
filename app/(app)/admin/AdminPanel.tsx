// app/(app)/admin/AdminPanel.tsx
"use client";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";

type UserRow = { id: string; email: string; is_admin: boolean };

export function AdminPanel({ initialUsers }: { initialUsers: UserRow[] }) {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Falha ao cadastrar."); return; }
    setUsers((u) => [...u, { id: data.id, email: data.email, is_admin: false }]);
    setEmail(""); setPassword("");
  }

  async function removeUser(id: string) {
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Falha ao remover."); return; }
    setUsers((u) => u.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">Gestão de acessos</h2>
        <p className="text-[var(--text-muted)]">Cadastre e remova quem pode acessar a plataforma.</p>
      </header>

      <Card>
        <form onSubmit={addUser} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="E-mail">
              <input className={inputClass} type="email" autoComplete="off" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Senha (mín. 8)">
              <input className={inputClass} type="password" autoComplete="new-password" value={password}
                onChange={(e) => setPassword(e.target.value)} required />
            </Field>
          </div>
          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Cadastrando…" : "Cadastrar usuário"}
          </Button>
        </form>
      </Card>

      <Card className="space-y-2">
        <h3 className="font-display text-lg mb-2">Usuários</h3>
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between border-b border-[var(--border)] py-2 text-sm">
            <span>{u.email}{u.is_admin && <span className="text-[var(--accent)]"> · admin</span>}</span>
            {!u.is_admin && (
              <Button type="button" variant="danger" onClick={() => removeUser(u.id)} className="px-0 text-sm">
                Remover
              </Button>
            )}
          </div>
        ))}
        {users.length === 0 && <p className="text-[var(--text-muted)] text-sm">Nenhum usuário ainda.</p>}
      </Card>
    </div>
  );
}
