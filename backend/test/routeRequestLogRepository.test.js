import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { recordRouteRequest } from "../src/db/routeRequestLogRepository.js";

describe("recordRouteRequest", () => {
  it("inserts a rounded duration and error code", async () => {
    let captured;
    const database = {
      query: async (sql, params) => {
        captured = { sql, params };
        return { rows: [{ id: 1, status: "error" }] };
      },
    };

    const row = await recordRouteRequest(
      { status: "error", durationMs: 123.6, errorCode: "ROUTE_NOT_FOUND" },
      database,
    );

    assert.match(captured.sql, /INSERT INTO route_request_logs/);
    assert.deepEqual(captured.params, ["error", 124, "ROUTE_NOT_FOUND"]);
    assert.equal(row.id, 1);
  });

  it("stores null for a missing error code", async () => {
    let params;
    const database = {
      query: async (_sql, values) => {
        params = values;
        return { rows: [{ id: 2 }] };
      },
    };

    await recordRouteRequest({ status: "success", durationMs: 40 }, database);

    assert.deepEqual(params, ["success", 40, null]);
  });

  it("rejects an unknown status before touching the database", async () => {
    const database = {
      query: async () => {
        throw new Error("should not be called");
      },
    };

    await assert.rejects(
      recordRouteRequest({ status: "pending", durationMs: 1 }, database),
      TypeError,
    );
  });
});
