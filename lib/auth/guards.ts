// lib/auth/guards.ts
export type SessionUser = { id: string; email: string } | null;
export type Profile = { id: string; is_admin: boolean } | null;
export type GuardResult = { ok: true } | { ok: false; redirect: string };

export function requireUser(user: SessionUser): GuardResult {
  return user ? { ok: true } : { ok: false, redirect: "/login" };
}

export function requireAdmin(user: SessionUser, profile: Profile): GuardResult {
  if (!user) return { ok: false, redirect: "/login" };
  if (!profile?.is_admin) return { ok: false, redirect: "/render" };
  return { ok: true };
}
