// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CONNECTION_FIELDS, connectionUpdates, maskedConnections } from "./connection-settings";

describe("connection settings", () => {
  it("no longer offers payout API login fields", () => expect([...CONNECTION_FIELDS]).toEqual(["reownProjectId"]));
  it("masks a configured Reown ID", () => expect(maskedConnections({ reown_project_id: "a".repeat(32) })).toEqual({ reownProjectId: "*********" }));
  it("keeps the existing ID when blank or masked", async () => {
    expect(await connectionUpdates({ reownProjectId: "" })).toEqual({});
    expect(await connectionUpdates({ reownProjectId: "*********" })).toEqual({});
  });
  it("saves a valid ID", async () => expect(await connectionUpdates({ reownProjectId: "b".repeat(32) })).toEqual({ reown_project_id: "b".repeat(32) }));
  it("rejects an invalid ID", async () => { await expect(connectionUpdates({ reownProjectId: "invalid" })).rejects.toThrow("32 hexadecimal"); });
});
