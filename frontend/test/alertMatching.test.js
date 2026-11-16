import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  alertMatchesSegment,
  alertsForItinerary,
  findMatchingSegment,
} from "../src/utils/alertMatching.js";

describe("TTC alert matching", () => {
  it("matches an alert to the same route number and transit type", () => {
    const alert = { routeNumbers: ["1"], routeType: "Subway" };
    const segment = { transportType: "Subway 1" };

    assert.equal(alertMatchesSegment(alert, segment), true);
  });

  it("does not confuse route 1 with route 10 or a different vehicle type", () => {
    const subwayAlert = { routeNumbers: ["1"], routeType: "Subway" };

    assert.equal(alertMatchesSegment(subwayAlert, { transportType: "Bus 10" }), false);
    assert.equal(alertMatchesSegment(subwayAlert, { transportType: "Bus 1" }), false);
  });

  it("matches TTC alerts by normalized affected stop names", () => {
    const alert = { stopStart: "York Mills", stopEnd: "Eglinton" };

    assert.equal(
      alertMatchesSegment(alert, {
        from: "York Mills Station",
        to: "Lawrence Station",
        transportType: "Subway 1",
      }),
      true,
    );
  });

  it("finds only alerts that apply to an itinerary and returns their segment", () => {
    const segments = [
      { transportType: "Walk", from: "Home", to: "Union Station" },
      { transportType: "Streetcar 510", from: "Union Station", to: "Spadina" },
    ];
    const matchingAlert = { id: "510", routeNumbers: ["510"], routeType: "Streetcar" };
    const unrelatedAlert = { id: "1", routeNumbers: ["1"], routeType: "Subway" };

    assert.equal(findMatchingSegment(matchingAlert, segments), segments[1]);
    assert.deepEqual(alertsForItinerary([matchingAlert, unrelatedAlert], { segments }), [matchingAlert]);
  });

  it("does not attach route-less, stop-less notices to every itinerary", () => {
    assert.equal(alertMatchesSegment({ title: "System notice" }, { transportType: "Bus 29" }), false);
  });
});
