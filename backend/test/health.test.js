import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

after(async () => {
  await pool.end();
});

describe("health endpoints", () => {
  it("reports that the Express service is running", async () => {
    const response = await request(app).get("/api/health");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      status: "ok",
      service: "united-transit-backend",
    });
  });

  it("returns JSON for unknown routes", async () => {
    const response = await request(app).get("/not-found");

    assert.equal(response.status, 404);
    assert.equal(response.body.status, "error");
  });
});
