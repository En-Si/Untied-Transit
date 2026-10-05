import { pool } from "./pool.js";

export class TripDataError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "TripDataError";
    this.code = code;
  }
}

export async function saveTrip(input, database = pool) {
  const trip = normalizeTripInput(input);
  const client = await database.connect();

  try {
    await client.query("BEGIN");

    const tripResult = await client.query(
      `INSERT INTO trips (
        device_id,
        start_location,
        final_destination,
        total_time,
        transfers_count
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [
        trip.deviceId,
        trip.startLocation,
        trip.finalDestination,
        trip.totalTime,
        trip.transfersCount,
      ],
    );

    const savedStops = [];

    for (const [index, stop] of trip.stops.entries()) {
      const stopResult = await client.query(
        `INSERT INTO trip_stops (
          trip_id,
          stop_order,
          location,
          layover_minutes
        )
        VALUES ($1, $2, $3, $4)
        RETURNING *`,
        [tripResult.rows[0].id, index + 1, stop.location, stop.layoverMinutes],
      );

      savedStops.push(mapStopRow(stopResult.rows[0]));
    }

    await client.query("COMMIT");

    return {
      ...mapTripRow(tripResult.rows[0]),
      stops: savedStops,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getTripById(tripId, database = pool) {
  const normalizedTripId = Number(tripId);

  if (!Number.isInteger(normalizedTripId) || normalizedTripId < 1) {
    throw new TripDataError(
      "INVALID_TRIP_ID",
      "Trip ID must be a positive integer.",
    );
  }

  const tripResult = await database.query(
    "SELECT * FROM trips WHERE id = $1",
    [normalizedTripId],
  );

  if (tripResult.rows.length === 0) {
    return null;
  }

  const stopsResult = await database.query(
    `SELECT *
     FROM trip_stops
     WHERE trip_id = $1
     ORDER BY stop_order ASC`,
    [normalizedTripId],
  );

  return {
    ...mapTripRow(tripResult.rows[0]),
    stops: stopsResult.rows.map(mapStopRow),
  };
}

function normalizeTripInput(input) {
  const {
    deviceId = null,
    startLocation,
    finalDestination,
    totalTime = null,
    transfersCount = 0,
    stops = [],
  } = input ?? {};

  if (typeof startLocation !== "string" || startLocation.trim() === "") {
    throw new TripDataError(
      "INVALID_START_LOCATION",
      "Start location is required.",
    );
  }

  if (
    typeof finalDestination !== "string" ||
    finalDestination.trim() === ""
  ) {
    throw new TripDataError(
      "INVALID_FINAL_DESTINATION",
      "Final destination is required.",
    );
  }

  if (deviceId !== null && typeof deviceId !== "string") {
    throw new TripDataError(
      "INVALID_DEVICE_ID",
      "Device ID must be a string.",
    );
  }

  if (totalTime !== null && typeof totalTime !== "string") {
    throw new TripDataError(
      "INVALID_TOTAL_TIME",
      "Total time must be a string.",
    );
  }

  if (!Number.isInteger(transfersCount) || transfersCount < 0) {
    throw new TripDataError(
      "INVALID_TRANSFERS_COUNT",
      "Transfers count must be a non-negative integer.",
    );
  }

  if (!Array.isArray(stops)) {
    throw new TripDataError("INVALID_STOPS", "Stops must be an array.");
  }

  return {
    deviceId: deviceId?.trim() || null,
    startLocation: startLocation.trim(),
    finalDestination: finalDestination.trim(),
    totalTime: totalTime?.trim() || null,
    transfersCount,
    stops: stops.map(normalizeStop),
  };
}

function normalizeStop(stop, index) {
  if (typeof stop?.location !== "string" || stop.location.trim() === "") {
    throw new TripDataError(
      "INVALID_STOP_LOCATION",
      `Stop ${index + 1} requires a location.`,
    );
  }

  const layoverMinutes = Number(stop.layoverMinutes ?? stop.layoverDuration ?? 0);

  if (!Number.isInteger(layoverMinutes) || layoverMinutes < 0) {
    throw new TripDataError(
      "INVALID_LAYOVER_MINUTES",
      `Stop ${index + 1} requires non-negative whole layover minutes.`,
    );
  }

  return {
    location: stop.location.trim(),
    layoverMinutes,
  };
}

function mapTripRow(row) {
  return {
    id: row.id,
    deviceId: row.device_id,
    startLocation: row.start_location,
    finalDestination: row.final_destination,
    totalTime: row.total_time,
    transfersCount: row.transfers_count,
    createdAt: row.created_at,
  };
}

function mapStopRow(row) {
  return {
    id: row.id,
    tripId: row.trip_id,
    stopOrder: row.stop_order,
    location: row.location,
    layoverMinutes: row.layover_minutes,
  };
}
