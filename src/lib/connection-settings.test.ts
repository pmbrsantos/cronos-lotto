// @vitest-environment node
import { describe, expect, it } from "vitest";
import { connectionUpdates, maskedConnections } from "./connection-settings";

describe("Admin connection settings", () => {
  it("returns only fixed masks for all configured credentials and identifiers", () => {
    expect(maskedConnections({ payout_username: "test-user", payout_password_hash: "test-hash", reown_project_id: "a".repeat(32) }, {})).toEqual({ payoutApiUsername: "*********", payoutApiPassword: "*********", reownProjectId: "*********" });
  });
  it("masks environment fallback credentials", () => {
    expect(maskedConnections({}, { username: "test-user", password: "test-password" })).toEqual({ payoutApiUsername: "*********", payoutApiPassword: "*********", reownProjectId: "" });
  });
  it("preserves every connection when blank or mask values are submitted", async () => {
    expect(await connectionUpdates({ payoutApiUsername: "", payoutApiPassword: "", reownProjectId: "*********" }, { payout_username: "test-user", payout_password_hash: "test-hash" }, {})).toEqual({});
  });
  it("accepts a new Reown ID without changing payout credentials", async () => {
    expect(await connectionUpdates({ reownProjectId: "b".repeat(32) }, {}, {})).toEqual({ reown_project_id: "b".repeat(32) });
  });
  it("rejects malformed Reown IDs", async () => {
    await expect(connectionUpdates({ reownProjectId: "invalid" }, {}, {})).rejects.toThrow("32 hexadecimal");
  });
  it("changes username independently while retaining the password hash", async () => {
    expect(await connectionUpdates({ payoutApiUsername: "replacement-user" }, { payout_password_hash: "existing-test-hash" }, {})).toEqual({ payout_username: "replacement-user" });
  });
  it("changes the password independently using the existing username", async () => {
    const update = await connectionUpdates({ payoutApiPassword: "test-only-password" }, { payout_username: "test-user", payout_password_hash: "previous-test-hash" }, {});
    expect(update.payout_username).toBe("test-user");
    expect(update.payout_password_hash === "previous-test-hash").toBe(false);
    expect(update.payout_password_hash === "test-only-password").toBe(false);
    expect(Object.keys(update)).toEqual(["payout_username", "payout_password_hash"]);
  });
  it("rejects passwords shorter than 12 characters", async () => {
    await expect(connectionUpdates({ payoutApiPassword: "short" }, { payout_username: "test-user" }, {})).rejects.toThrow("at least 12");
  });
  it("rejects unusable basic auth usernames", async () => {
    await expect(connectionUpdates({ payoutApiUsername: "bad:user" }, { payout_password_hash: "test-hash" }, {})).rejects.toThrow("colons");
  });
});