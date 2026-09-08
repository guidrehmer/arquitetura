// tests/api/me.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

let currentUser: { id: string } | null = { id: "u1" };
const singleMock = vi.fn();
const eqMock = vi.fn(() => ({ single: singleMock }));
const selectMock = vi.fn(() => ({ eq: eqMock }));
const fromMock = vi.fn(() => ({ select: selectMock }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    from: fromMock,
  }),
}));

import { GET } from "@/app/api/me/route";

describe("GET /api/me", () => {
  beforeEach(() => {
    currentUser = { id: "u1" };
    singleMock.mockReset();
    fromMock.mockClear(); selectMock.mockClear(); eqMock.mockClear();
  });

  it("401 sem sessão", async () => {
    currentUser = null;
    const res = await GET();
    expect(res.status).toBe(401);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("200 com o saldo do perfil", async () => {
    singleMock.mockResolvedValue({ data: { credits: 42 }, error: null });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ credits: 42 });
    expect(fromMock).toHaveBeenCalledWith("profiles");
    expect(selectMock).toHaveBeenCalledWith("credits");
    expect(eqMock).toHaveBeenCalledWith("id", "u1");
  });

  it("503 quando a consulta falha", async () => {
    singleMock.mockResolvedValue({ data: null, error: { message: "x" } });
    const res = await GET();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("Serviço indisponível.");
  });

  it("503 quando o perfil não existe", async () => {
    singleMock.mockResolvedValue({ data: null, error: null });
    const res = await GET();
    expect(res.status).toBe(503);
  });
});
