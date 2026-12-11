// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { handle } from "./lotto.server";

describe("Connection configuration access", () => {
  beforeEach(() => { mocks.getUser.mockReset(); mocks.from.mockReset(); });
  it.each(["GET", "PUT"])("rejects anonymous %s settings access", async method => {
    const result = await handle({ method, path: "/api/admin/site-settings", headers: new Headers(), query: new URLSearchParams(), body: {} });
    expect(result.status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it.each(["GET", "PUT"])("rejects authenticated non-admin %s access", async method => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "test-user", app_metadata: { providers: ["google"] } } } });
    const builder = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) };
    mocks.from.mockReturnValue(builder);
    const result = await handle({ method, path: "/api/admin/site-settings", headers: new Headers({ authorization: "Bearer test-token" }), query: new URLSearchParams(), body: {} });
    expect(result.status).toBe(403);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith("user_roles");
  });
  it("public wallet configuration returns only the required public project identifier", async () => {
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: { reown_project_id: "c".repeat(32), payout_username: "test-user", payout_password_hash: "test-hash" }, error: null }) });
    const result = await handle({ method: "GET", path: "/config/walletconnect", headers: new Headers(), query: new URLSearchParams(), body: null });
    expect(result).toEqual({ status: 200, body: { projectId: "c".repeat(32) } });
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});