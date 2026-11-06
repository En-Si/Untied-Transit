import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { geocodeStop, planRoute,} from "../src/services/routingService.js";

describe("routingService", () => {
  it("geocodes Union Station Toronto", async () => {
    const result = await geocodeStop("Union Station Toronto");

    assert.ok(result);
    assert.equal(typeof result.name, "string");
    assert.equal(typeof result.lat, "number");
    assert.equal(typeof result.lon, "number");
  });

  it("plans a route from Seneca Newnham to Union Station", async () => {
    const from = {
      lat: 43.7976389,
      lon: -79.3544895,
      name: "Seneca Newnham",
    };

    const to = {
      lat: 43.645195,
      lon: -79.3806,
      name: "Union Station",
    };

    const result = await planRoute(
      from,
      to,
      new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    );

    // Check that the normalized route has the information we need.
    assert.equal(typeof result.totalTime, "string");
    assert.equal(typeof result.transfersCount, "number");
    assert.ok(Array.isArray(result.segments));
    assert.ok(result.segments.length > 0);

    // Check that every route segment has the expected fields.
    for (const segment of result.segments) {
      assert.equal(typeof segment.from, "string");
      assert.equal(typeof segment.to, "string");
      assert.equal(typeof segment.transportType, "string");
      assert.equal(typeof segment.duration, "string");
    }
  });
});