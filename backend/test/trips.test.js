import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  deleteTrip,
  getSavedTrips,
  getTripById,
  TripDataError,
} from "../src/db/tripRepository.js";

describe("Saved Trips database functions", () => {
  it("lists trips for the correct device", async () => {
    const database = {
        query: async (sql, params) => {
        // retrieve trips belonging to this device.
        if (sql.includes("FROM trips")) {
            assert.match(sql, /WHERE trips\.device_id = \$1/);
            assert.deepEqual(params, ["device-123"]);

            return {
            rows: [
                {
                id: 1,
                device_id: "device-123",
                start_location: "Seneca College",
                final_destination: "Union Station",
                created_at: new Date(),
                },
            ],
            };
        }
        // retrieve the intermediate stops for the trip.
        if (sql.includes("FROM trip_stops")) {
            assert.match(sql, /WHERE trip_id = \$1/);
            assert.deepEqual(params, [1]);

            return { rows: [] };
        }

        throw new Error(`Unexpected SQL query: ${sql}`);
        },
    };
    const trips = await getSavedTrips("device-123", database);

    assert.equal(trips.length, 1);
    assert.equal(trips[0].startLocation, "Seneca College");
    assert.equal(trips[0].deviceId, "device-123");
    assert.deepEqual(trips[0].stops, []);
    });

  it("rejects a missing device ID", async () => {
    await assert.rejects(
      getSavedTrips(""),
      (error) =>
        error instanceof TripDataError &&
        error.code === "INVALID_DEVICE_ID",
    );
  });

  it("deletes a trip belonging to the device", async () => {
    const database = {
      query: async (sql, params) => {
        assert.match(sql, /DELETE FROM trips/);
        assert.deepEqual(params, [5, "device-123"]);

        return { rows: [{ id: 5 }] };
      },
    };

    const deleted = await deleteTrip(5, "device-123", database);

    assert.equal(deleted, true);
  });

  it("returns false when no matching trip exists", async () => {
    const database = {
      query: async () => ({ rows: [] }),
    };

    const deleted = await deleteTrip(99, "device-123", database);

    assert.equal(deleted, false);
  });

  it("rejects invalid trip IDs", async () => {
    await assert.rejects(
      deleteTrip("invalid", "device-123"),
      (error) =>
        error instanceof TripDataError &&
        error.code === "INVALID_TRIP_ID",
    );
  });

  it("retrieves a trip belonging to the correct device", async () => {
    const database = {
      query: async (sql, params) => {
        if (sql.includes("FROM trips")) {
          assert.match(sql, /device_id = \$2/);
          assert.deepEqual(params, [5, "device-123"]);

          return {
            rows: [
              {
                id: 5,
                device_id: "device-123",
                start_location: "Seneca College",
                final_destination: "Union Station",
              },
            ],
          };
        }

        if (sql.includes("FROM trip_stops")) {
          assert.deepEqual(params, [5]);
          return { rows: [] };
        }

        throw new Error("Unexpected database query");
      },
    };

    const trip = await getTripById(5, "device-123", database);

    assert.equal(trip.id, 5);
    assert.equal(trip.startLocation, "Seneca College");
    assert.deepEqual(trip.stops, []);
  });

  it("rejects retrieving a trip without a device ID", async () => {
    await assert.rejects(
      getTripById(5, ""),
      (error) =>
        error instanceof TripDataError &&
        error.code === "INVALID_DEVICE_ID",
    );
  });
});
