import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

after(async () => {
  await pool.end();
});

describe("GET /api/alerts", () => {
  it("returns live TTC alerts without hardcoded fallbacks", async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => ({
      ok: true,
      async json() {
        return {
          lastUpdated: "2026-11-15T18:00:00.000Z",
          routes: [
            {
              id: "alert-1",
              route: "1",
              routeType: "Subway",
              stopStart: "York Mills",
              stopEnd: "Eglinton",
              effect: "REDUCED_SERVICE",
              severity: "Critical",
              title: "Nightly service reduction",
              description: "No subway service between York Mills and Eglinton.",
              activePeriodGroup: ["Current"],
            },
          ],
          accessibility: [],
          siteWide: [],
          siteWideCustom: [],
          generalCustom: [],
        };
      },
    });

    try {
      const response = await request(app).get("/api/alerts");

      assert.equal(response.status, 200);
      assert.equal(response.body.live, true);
      assert.equal(response.body.source, "ttc-live");
      assert.equal(response.body.alerts.length, 1);
      assert.equal(response.body.alerts[0].line, "Line 1");
      assert.deepEqual(response.body.alerts[0].routeNumbers, ["1"]);
      assert.equal(response.body.alerts[0].stopStart, "York Mills");
      assert.ok(!JSON.stringify(response.body).includes("ttc-fallback"));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("returns an empty list when live alerts are unavailable", async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => {
      throw new Error("network down");
    };

    try {
      const response = await request(app).get("/api/alerts");

      assert.equal(response.status, 503);
      assert.equal(response.body.live, false);
      assert.deepEqual(response.body.alerts, []);
      assert.ok(!JSON.stringify(response.body).includes("ttc-fallback"));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
