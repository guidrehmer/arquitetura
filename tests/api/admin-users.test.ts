// tests/api/admin-users.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// --- client de sessão (anon + cookies): getUser e leitura do perfil do chamador
let currentUser: { id: string } | null = { id: "admin-1" };
const callerProfile = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: callerProfile }) }) }),
  }),
}));

// --- client admin (service role)
const createUser = vi.fn();
const deleteUser = vi.fn();
const insertMock = vi.fn();
const maybeSingleMock = vi.fn();
const adminFrom = vi.fn(() => ({
  insert: insertMock,
  select: () => ({ eq: () => ({ maybeSingle: maybeSingleMock }) }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { createUser, deleteUser } },
    from: adminFrom,
  }),
}));

import { POST, DELETE } from "@/app/api/admin/users/route";

const ADMIN_ID = "11111111-1111-1111-1111-111111111111";
const TARGET_ID = "22222222-2222-2222-2222-222222222222";

function post(body: unknown) {
  return new Request("http://x/api/admin/users", { method: "POST", body: JSON.stringify(body) });
}
function del(body: unknown) {
  return new Request("http://x/api/admin/users", { method: "DELETE", body: JSON.stringify(body) });
}

beforeEach(() => {
  currentUser = { id: ADMIN_ID };
  callerProfile.mockReset().mockResolvedValue({ data: { is_admin: true }, error: null });
  createUser.mockReset();
  deleteUser.mockReset().mockResolvedValue({ error: null });
  insertMock.mockReset().mockResolvedValue({ error: null });
  maybeSingleMock.mockReset().mockResolvedValue({ data: { is_admin: false }, error: null });
  adminFrom.mockClear();
});

describe("POST /api/admin/users", () => {
  it("401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(401);
  });

  it("403 quando o chamador não é admin", async () => {
    callerProfile.mockResolvedValue({ data: { is_admin: false }, error: null });
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(403);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("503 quando falha ao ler o perfil do chamador", async () => {
    callerProfile.mockResolvedValue({ data: null, error: { message: "db" } });
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(503);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("400 quando o corpo JSON é null (não um objeto)", async () => {
    const res = await POST(post(null));
    expect(res.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("400 e-mail inválido", async () => {
    const res = await POST(post({ email: "nope", password: "12345678" }));
    expect(res.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("409 e-mail duplicado", async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { message: "User already registered" } });
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(409);
  });

  it("500 com rollback quando o insert do perfil falha", async () => {
    createUser.mockResolvedValue({ data: { user: { id: TARGET_ID } }, error: null });
    insertMock.mockResolvedValue({ error: { message: "insert failed" } });
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(500);
    expect(deleteUser).toHaveBeenCalledWith(TARGET_ID);
  });

  it("200 cria usuário com 100 créditos", async () => {
    createUser.mockResolvedValue({ data: { user: { id: TARGET_ID } }, error: null });
    const res = await POST(post({ email: "a@b.co", password: "12345678" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: TARGET_ID, email: "a@b.co", credits: 100 });
    expect(insertMock).toHaveBeenCalledWith({
      id: TARGET_ID, email: "a@b.co", is_admin: false, credits: 100,
    });
    expect(deleteUser).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/admin/users", () => {
  it("400 quando o corpo JSON é null (não um objeto)", async () => {
    const res = await DELETE(del(null));
    expect(res.status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("400 id inválido", async () => {
    const res = await DELETE(del({ id: "not-a-uuid" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("id inválido.");
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("400 auto-remoção", async () => {
    const res = await DELETE(del({ id: ADMIN_ID }));
    expect(res.status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("403 quando o alvo é admin", async () => {
    maybeSingleMock.mockResolvedValue({ data: { is_admin: true }, error: null });
    const res = await DELETE(del({ id: TARGET_ID }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Não é possível remover um administrador.");
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("503 quando a consulta do alvo falha", async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: { message: "db" } });
    const res = await DELETE(del({ id: TARGET_ID }));
    expect(res.status).toBe(503);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("200 remove usuário comum", async () => {
    const res = await DELETE(del({ id: TARGET_ID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(deleteUser).toHaveBeenCalledWith(TARGET_ID);
  });
});
