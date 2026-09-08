// lib/auth/validate.ts
export type NewUser = { email: string; password: string };
export type ValidateResult = { ok: true } | { ok: false; error: string };

export function validateNewUser({ email, password }: NewUser): ValidateResult {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "E-mail inválido." };
  }
  if (password.length < 8) {
    return { ok: false, error: "A senha deve ter ao menos 8 caracteres." };
  }
  return { ok: true };
}
