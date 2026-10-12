import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { saveTrip } from "../src/db/tripRepository.js";

const testDeviceIds = [
  "integration-save",
  "integration-rollback",
  "integration-schema",
];

before(async () => {
  await removeTestTrips();
});

after(async () => {
  await removeTestTrips();
  await pool.end();
});

describe("trip persistence", () => {
  it("stores and retrieves a trip with ordered stops", async () => {
    const createResponse = await request(app).post("/api/trips").send({
      deviceId: "integration-save",
      startingLocation: "Seneca Newnham",
      finalDestination: "Union Station",
      totalTime: "62 mins",
      transfersCount: 2,
      stops: [
        {
          location: "Finch Station",
          layoverDuration: 10,
        },
        {
          location: "Eglinton Station",
          layoverDuration: 5,
        },
      ],
    });

    assert.equal(createResponse.status, 201);
    assert.equal(createResponse.body.status, "ok");
    assert.ok(Number.isInteger(createResponse.body.trip.id));
    assert.deepEqual(
      createResponse.body.trip.stops.map((stop) => ({
        stopOrder: stop.stopOrder,
        location: stop.location,
        layoverMinutes: stop.layoverMinutes,
      })),
      [
        {
          stopOrder: 1,
          location: "Finch Station",
          layoverMinutes: 10,
        },
        {
          stopOrder: 2,
          location: "Eglinton Station",
          layoverMinutes: 5,
        },
      ],
    );

    const retrieveResponse = await request(app).get(
      `/api/trips/${createResponse.body.trip.id}`,
    );

    assert.equal(retrieveResponse.status, 200);
    assert.equal(retrieveResponse.body.trip.startLocation, "Seneca Newnham");
    assert.equal(retrieveResponse.body.trip.finalDestination, "Union Station");
    assert.equal(retrieveResponse.body.trip.totalTime, "62 mins");
    assert.equal(retrieveResponse.body.trip.transfersCount, 2);
    assert.deepEqual(
      retrieveResponse.body.trip.stops.map((stop) => stop.location),
      ["Finch Station", "Eglinton Station"],
    );
    assert.equal(retrieveResponse.body.trip.selectedRouteOption, 1);
    assert.equal(retrieveResponse.body.trip.stops[0].latitude, null);
    assert.equal(retrieveResponse.body.trip.stops[0].departureTime, null);
  });

  it("stores selected route option, clock times, and optional coordinates", async () => {
    const createResponse = await request(app).post("/api/trips").send({
      deviceId: "integration-schema",
      startingLocation: "Seneca Newnham",
      finalDestination: "Union Station",
      totalTime: "62 mins",
      transfersCount: 2,
      selectedRouteOption: 2,
      startTime: "2026-10-12T14:00:00.000Z",
      endTime: "2026-10-12T15:02:00.000Z",
      stops: [
        {
          location: "Finch Station",
          layoverDuration: 10,
          latitude: 43.7807,
          longitude: -79.4153,
          arrivalTime: "2026-10-12T14:18:00.000Z",
          departureTime: "2026-10-12T14:28:00.000Z",
        },
        {
          location: "Eglinton Station",
          layoverDuration: 5,
          lat: 43.7074,
          lon: -79.3984,
          arrivalTime: "2026-10-12T14:41:00.000Z",
          departureTime: "2026-10-12T14:46:00.000Z",
        },
      ],
    });

    assert.equal(createResponse.status, 201);

    const retrieveResponse = await request(app).get(
      `/api/trips/${createResponse.body.trip.id}`,
    );

    assert.equal(retrieveResponse.status, 200);
    assert.equal(retrieveResponse.body.trip.selectedRouteOption, 2);
    assert.equal(
      new Date(retrieveResponse.body.trip.startTime).toISOString(),
      "2026-10-12T14:00:00.000Z",
    );
    assert.equal(
      new Date(retrieveResponse.body.trip.endTime).toISOString(),
      "2026-10-12T15:02:00.000Z",
    );
    assert.equal(retrieveResponse.body.trip.stops[0].stopOrder, 1);
    assert.equal(retrieveResponse.body.trip.stops[0].layoverMinutes, 10);
    assert.equal(retrieveResponse.body.trip.stops[0].latitude, 43.7807);
    assert.equal(retrieveResponse.body.trip.stops[0].longitude, -79.4153);
    assert.equal(
      new Date(retrieveResponse.body.trip.stops[0].arrivalTime).toISOString(),
      "2026-10-12T14:18:00.000Z",
    );
    assert.equal(
      new Date(retrieveResponse.body.trip.stops[0].departureTime).toISOString(),
      "2026-10-12T14:28:00.000Z",
    );
    assert.equal(retrieveResponse.body.trip.stops[1].latitude, 43.7074);
    assert.equal(retrieveResponse.body.trip.stops[1].longitude, -79.3984);
  });

  it("rolls back the trip when a stop cannot be stored", async () => {
    await assert.rejects(
      saveTrip({
        deviceId: "integration-rollback",
        startLocation: "Seneca Newnham",
        finalDestination: "Union Station",
        stops: [
          {
            location: "x".repeat(300),
            layoverMinutes: 5,
          },
        ],
      }),
    );

    const result = await pool.query(
      "SELECT COUNT(*)::integer AS count FROM trips WHERE device_id = $1",
      ["integration-rollback"],
    );

    assert.equal(result.rows[0].count, 0);
  });

  it("returns 404 for a trip that does not exist", async () => {
    const response = await request(app).get("/api/trips/2147483647");

    assert.equal(response.status, 404);
    assert.equal(response.body.errorCode, "TRIP_NOT_FOUND");
  });
});

async function removeTestTrips() {
  await pool.query(
    "DELETE FROM trips WHERE device_id = ANY($1::varchar[])",
    [testDeviceIds],
  );
}
