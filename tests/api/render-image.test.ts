// tests/api/render-image.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

let currentUser: { id: string } | null = { id: "u1" };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
  }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

import { POST } from "@/app/api/render-image/route";

function req(body: unknown) {
  return new Request("http://x/api/render-image", {
    method: "POST", body: JSON.stringify(body),
  });
}

describe("POST /api/render-image", () => {
  beforeEach(() => {
    currentUser = { id: "u1" };
    fetchMock.mockReset();
    process.env.GOOGLE_API_KEY = "k";
  });

  it("401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(req({ prompt: "x", aspectRatio: "16:9" }));
    expect(res.status).toBe(401);
  });

  it("400 sem prompt", async () => {
    const res = await POST(req({ aspectRatio: "16:9" }));
    expect(res.status).toBe(400);
  });

  it("400 quando a referência excede o limite", async () => {
    const huge = "A".repeat(7_000_001);
    const res = await POST(req({ prompt: "x", aspectRatio: "16:9", referenceImage: huge }));
    expect(res.status).toBe(400);
  });

  it("200 com imagem do Gemini", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: "QUJD" } },
      ] } }] }),
    });
    const res = await POST(req({ prompt: "sala", aspectRatio: "16:9" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ image: "QUJD", mimeType: "image/png" });
  });
});
