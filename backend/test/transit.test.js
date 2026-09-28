import assert from "node:assert/strict";
import { after, afterEach, describe, it } from "node:test";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

after(async () => {
  await pool.end();
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

describe("POST /api/transit/plan", () => {
  it("returns a normalized Start-to-Destination route", async () => {
    const providerResponses = [
      jsonResponse([
        {
          id: "start",
          name: "Seneca Newnham",
          lat: 43.7976389,
          lon: -79.3544895,
        },
      ]),
      jsonResponse([
        {
          id: "destination",
          name: "Union Station",
          lat: 43.645195,
          lon: -79.3806,
        },
      ]),
      jsonResponse({
        itineraries: [
          {
            duration: 1800,
            legs: [
              {
                mode: "BUS",
                from: { name: "START" },
                to: { name: "END" },
                duration: 1800,
                startTime: "2026-09-28T14:00:00Z",
                endTime: "2026-09-28T14:30:00Z",
                routeShortName: "39",
              },
            ],
          },
        ],
      }),
    ];

    globalThis.fetch = async () => providerResponses.shift();

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: " Seneca Newnham ",
      finalDestination: " Union Station ",
      stops: [],
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.status, "ok");
    assert.equal(response.body.totalTime, "30 mins");
    assert.equal(response.body.transfersCount, 0);
    assert.deepEqual(response.body.segments[0], {
      from: "Seneca Newnham",
      to: "Union Station",
      transportType: "Bus 39",
      duration: "30 mins",
      departureTime: "2026-09-28T14:00:00Z",
      arrivalTime: "2026-09-28T14:30:00Z",
    });
    assert.equal(providerResponses.length, 0);
  });

  it("rejects missing locations before calling the provider", async () => {
    let providerCalled = false;
    globalThis.fetch = async () => {
      providerCalled = true;
      return jsonResponse({});
    };

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: " ",
      finalDestination: "Union Station",
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.errorCode, "INVALID_REQUEST");
    assert.equal(providerCalled, false);
  });

  it("returns a clear error when the provider finds no route", async () => {
    const providerResponses = [
      jsonResponse([
        {
          id: "start",
          name: "Seneca Newnham",
          lat: 43.7976389,
          lon: -79.3544895,
        },
      ]),
      jsonResponse([
        {
          id: "destination",
          name: "Union Station",
          lat: 43.645195,
          lon: -79.3806,
        },
      ]),
      jsonResponse({ itineraries: [] }),
    ];

    globalThis.fetch = async () => providerResponses.shift();

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: "Seneca Newnham",
      finalDestination: "Union Station",
    });

    assert.equal(response.status, 404);
    assert.equal(response.body.errorCode, "ROUTE_NOT_FOUND");
    assert.equal(providerResponses.length, 0);
  });
});
