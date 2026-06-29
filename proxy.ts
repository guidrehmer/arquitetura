// proxy.ts
// Next.js 16 renomeou o convention `middleware` para `proxy`
// (export function middleware -> export function proxy). Comportamento idêntico.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { requireUser, requireAdmin } from "@/lib/auth/guards";

const PUBLIC_PATHS = ["/login"];

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookiesToSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  const path = req.nextUrl.pathname;
  const sessionUser = user ? { id: user.id, email: user.email ?? "" } : null;

  if (PUBLIC_PATHS.includes(path)) return res;

  const userCheck = requireUser(sessionUser);
  if (!userCheck.ok) {
    return NextResponse.redirect(new URL(userCheck.redirect, req.url));
  }

  if (path.startsWith("/admin")) {
    const { data: profile, error } = await supabase
      .from("profiles").select("id, is_admin").eq("id", user!.id).single();
    // Fail-closed: erro ao ler o perfil nega o acesso ao admin.
    const adminCheck = error
      ? { ok: false as const, redirect: "/render" }
      : requireAdmin(sessionUser, profile ?? null);
    if (!adminCheck.ok) {
      return NextResponse.redirect(new URL(adminCheck.redirect, req.url));
    }
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
