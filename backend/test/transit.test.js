import assert from "node:assert/strict";
import { after, afterEach, describe, it } from "node:test";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const originalFetch = globalThis.fetch;

// Keep these tests independent of PostgreSQL; logging has its own tests below.
const noopRouteLogger = async () => {};
app.locals.recordRouteRequest = noopRouteLogger;

afterEach(() => {
  globalThis.fetch = originalFetch;
  app.locals.recordRouteRequest = noopRouteLogger;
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
      coordinates: [],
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

  it("routes through multiple intermediate stops with route options", async () => {
  const providerResponses = [
    // Geocode starting location
    jsonResponse([
      {
        id: "start",
        name: "Seneca Newnham",
        lat: 43.7976,
        lon: -79.3545,
        country: "CA",
      },
    ]),

    // Geocode Stop 1
    jsonResponse([
      {
        id: "stop1",
        name: "Union Station",
        lat: 43.6452,
        lon: -79.3806,
        country: "CA",
      },
    ]),

    // Geocode Stop 2
    jsonResponse([
      {
        id: "stop2",
        name: "Eaton Centre",
        lat: 43.6544,
        lon: -79.3807,
        country: "CA",
      },
    ]),

    // Geocode final destination
    jsonResponse([
      {
        id: "destination",
        name: "Yorkdale",
        lat: 43.7255,
        lon: -79.4521,
        country: "CA",
      },
    ]),

    // OPTION 1

    // Seneca -> Union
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
              routeShortName: "39",
            },
          ],
        },
        {
          duration: 2100,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 2100,
              routeShortName: "939",
            },
          ],
        },
      ],
    }),

    // Union -> Eaton Centre
    jsonResponse({
      itineraries: [
        {
          duration: 600,
          legs: [
            {
              mode: "SUBWAY",
              from: { name: "START" },
              to: { name: "END" },
              duration: 600,
              routeShortName: "1",
            },
          ],
        },
        {
          duration: 900,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 900,
              routeShortName: "97",
            },
          ],
        },
      ],
    }),

    // Eaton Centre -> Yorkdale
    jsonResponse({
      itineraries: [
        {
          duration: 1200,
          legs: [
            {
              mode: "SUBWAY",
              from: { name: "START" },
              to: { name: "END" },
              duration: 1200,
              routeShortName: "1",
            },
          ],
        },
        {
          duration: 1500,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 1500,
              routeShortName: "29",
            },
          ],
        },
      ],
    }),

    // OPTION 2 - The backend calls Transitous again while building the second complete multi-stop itinerary.

    // Seneca -> Union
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
              routeShortName: "39",
            },
          ],
        },
        {
          duration: 2100,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 2100,
              routeShortName: "939",
            },
          ],
        },
      ],
    }),

    // Union -> Eaton Centre
    jsonResponse({
      itineraries: [
        {
          duration: 600,
          legs: [
            {
              mode: "SUBWAY",
              from: { name: "START" },
              to: { name: "END" },
              duration: 600,
              routeShortName: "1",
            },
          ],
        },
        {
          duration: 900,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 900,
              routeShortName: "97",
            },
          ],
        },
      ],
    }),

    // Eaton Centre -> Yorkdale
    jsonResponse({
      itineraries: [
        {
          duration: 1200,
          legs: [
            {
              mode: "SUBWAY",
              from: { name: "START" },
              to: { name: "END" },
              duration: 1200,
              routeShortName: "1",
            },
          ],
        },
        {
          duration: 1500,
          legs: [
            {
              mode: "BUS",
              from: { name: "START" },
              to: { name: "END" },
              duration: 1500,
              routeShortName: "29",
            },
          ],
        },
      ],
    }),
  ];

  globalThis.fetch = async () => providerResponses.shift();

  const response = await request(app).post("/api/transit/plan").send({
    startingLocation: "Seneca Newnham",
    finalDestination: "Yorkdale",
    stops: [
      {
        location: "Union Station",
        layoverDuration: 15,
      },
      {
        location: "Eaton Centre",
        layoverDuration: 10,
      },
    ],
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");

  // The backend should return two complete route options.
  assert.equal(response.body.itineraries.length, 2);

  // Option 1:
  // 30 + 15 + 10 + 10 + 20 = 85 minutes
  assert.equal(response.body.itineraries[0].totalTime, "85 mins");

  // Option 2:
  // 35 + 15 + 15 + 10 + 25 = 100 minutes
  assert.equal(response.body.itineraries[1].totalTime, "100 mins");

  // The primary response should still be Option 1.
  assert.equal(response.body.totalTime, "85 mins");

  // Both intermediate stops should appear as layovers.
  const option1Layovers = response.body.itineraries[0].segments.filter(
    (segment) => segment.transportType.includes("Layover")
  );

  assert.equal(option1Layovers.length, 2);
  assert.equal(option1Layovers[0].from, "Union Station");
  assert.equal(option1Layovers[1].from, "Eaton Centre");

  // Verify that Option 2 actually used the second Transitous alternatives.
  const option2TransportTypes =
    response.body.itineraries[1].segments.map(
      (segment) => segment.transportType
    );

  assert.ok(option2TransportTypes.includes("Bus 939"));
  assert.ok(option2TransportTypes.includes("Bus 97"));
  assert.ok(option2TransportTypes.includes("Bus 29"));

  // Every mocked Transitous response should have been used.
  assert.equal(providerResponses.length, 0);
});

it("returns location suggestions", async () => {
  globalThis.fetch = async () =>
    jsonResponse([
      {
        name: "Union Station",
        lat: 43.6453,
        lon: -79.3806,
        areas: [{ name: "Toronto" }, { name: "Ontario" }],
      },
    ]);

  const response = await request(app).get("/api/transit/suggest?q=union");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.suggestions, [
    {
      name: "Union Station",
      label: "Union Station, Toronto, Ontario",
      lat: 43.6453,
      lon: -79.3806,
    },
  ]);
});
});
describe("route request logging", () => {
  // The log is written after the response is sent, so wait one tick.
  const nextTick = () => new Promise((resolve) => setImmediate(resolve));

  it("records a success row for a planned route", async () => {
    const logged = [];
    app.locals.recordRouteRequest = async (entry) => {
      logged.push(entry);
    };

    globalThis.fetch = async (url) => {
      if (String(url).includes("/v5/plan")) {
        return jsonResponse({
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
        });
      }

      return jsonResponse([
        { id: "place", name: "Place", lat: 43.7, lon: -79.4 },
      ]);
    };

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: "Seneca Newnham",
      finalDestination: "Union Station",
      stops: [],
    });

    await nextTick();

    assert.equal(response.status, 200);
    assert.equal(logged.length, 1);
    assert.equal(logged[0].status, "success");
    assert.equal(logged[0].errorCode, null);
    assert.ok(logged[0].durationMs >= 0);
  });

  it("records an error row with the error code", async () => {
    const logged = [];
    app.locals.recordRouteRequest = async (entry) => {
      logged.push(entry);
    };

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: " ",
      finalDestination: "Union Station",
    });

    await nextTick();

    assert.equal(response.status, 400);
    assert.equal(logged.length, 1);
    assert.equal(logged[0].status, "error");
    assert.equal(logged[0].errorCode, "INVALID_REQUEST");
  });

  it("still answers the user when the log cannot be written", async () => {
    app.locals.recordRouteRequest = async () => {
      throw new Error("database unavailable");
    };

    const response = await request(app).post("/api/transit/plan").send({
      startingLocation: " ",
      finalDestination: "Union Station",
    });

    await nextTick();

    assert.equal(response.status, 400);
    assert.equal(response.body.errorCode, "INVALID_REQUEST");
  });
});
