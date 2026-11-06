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
        transfers_count,
        selected_route_option,
        start_time,
        end_time
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        trip.deviceId,
        trip.startLocation,
        trip.finalDestination,
        trip.totalTime,
        trip.transfersCount,
        trip.selectedRouteOption,
        trip.startTime,
        trip.endTime,
      ],
    );

    const savedStops = [];

    for (const [index, stop] of trip.stops.entries()) {
      const stopResult = await client.query(
        `INSERT INTO trip_stops (
          trip_id,
          stop_order,
          location,
          layover_minutes,
          latitude,
          longitude,
          departure_time,
          arrival_time
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          tripResult.rows[0].id,
          index + 1,
          stop.location,
          stop.layoverMinutes,
          stop.latitude,
          stop.longitude,
          stop.departureTime,
          stop.arrivalTime,
        ],
      );

      savedStops.push(mapStopRow(stopResult.rows[0]));
    }

    if (trip.name !== null) {
      await client.query(
      `INSERT INTO bookmarks (trip_id, name)
      VALUES ($1, $2)`,
      [tripResult.rows[0].id, trip.name],
    );
  }
  await client.query("COMMIT");
  
  return {
    ...mapTripRow(tripResult.rows[0]),
    name: trip.name,
    stops: savedStops,
  };
  } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
}

export async function getTripById(tripId, deviceId, database = pool) {
  const normalizedTripId = Number(tripId);

  if (!Number.isSafeInteger(normalizedTripId) || normalizedTripId < 1) {
    throw new TripDataError(
      "INVALID_TRIP_ID",
      "Trip ID must be a positive integer.",
    );
  }

  if (typeof deviceId !== "string" || !deviceId.trim()) {
    throw new TripDataError(
      "INVALID_DEVICE_ID",
      "Device ID is required.",
    );
  }

  const tripResult = await database.query(
    `SELECT trips.*, bookmarks.name
    FROM trips
    LEFT JOIN LATERAL (
      SELECT name
      FROM bookmarks
      WHERE trip_id = trips.id
      ORDER BY saved_at DESC, id DESC
      LIMIT 1
    ) AS bookmarks ON TRUE
    WHERE trips.id = $1 AND trips.device_id = $2`,
    [normalizedTripId, deviceId.trim()],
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
    name = null,
    startLocation,
    finalDestination,
    totalTime = null,
    transfersCount = 0,
    selectedRouteOption = 1,
    startTime = null,
    endTime = null,
    stops = [],
  } = input ?? {};

  if (typeof startLocation !== "string" || startLocation.trim() === "") {
    throw new TripDataError(
      "INVALID_START_LOCATION",
      "Start location is required.",
    );
  }

  if (typeof finalDestination !== "string" || finalDestination.trim() === "") {
    throw new TripDataError(
      "INVALID_FINAL_DESTINATION",
      "Final destination is required.",
    );
  }

  if (deviceId !== null && typeof deviceId !== "string") {
    throw new TripDataError("INVALID_DEVICE_ID", "Device ID must be a string.");
  }

  if (name !== null && (typeof name !== "string" || !name.trim() || name.trim().length > 255)) {
    throw new TripDataError(
      "INVALID_TRIP_NAME",
      "Trip name must contain between 1 and 255 characters.",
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

  if (!Number.isInteger(selectedRouteOption) || selectedRouteOption < 1) {
    throw new TripDataError(
      "INVALID_ROUTE_OPTION",
      "Selected route option must be an integer of 1 or greater.",
    );
  }

  if (!Array.isArray(stops)) {
    throw new TripDataError("INVALID_STOPS", "Stops must be an array.");
  }

  return {
    deviceId: deviceId?.trim() || null,
    name: name?.trim() || null,
    startLocation: startLocation.trim(),
    finalDestination: finalDestination.trim(),
    totalTime: totalTime?.trim() || null,
    transfersCount,
    selectedRouteOption,
    startTime: normalizeTimestamp(startTime, "INVALID_START_TIME", "Start time"),
    endTime: normalizeTimestamp(endTime, "INVALID_END_TIME", "End time"),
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

  const layoverMinutes = Number(
    stop.layoverMinutes ?? stop.layoverDuration ?? 0,
  );

  if (!Number.isInteger(layoverMinutes) || layoverMinutes < 0) {
    throw new TripDataError(
      "INVALID_LAYOVER_MINUTES",
      `Stop ${index + 1} requires non-negative whole layover minutes.`,
    );
  }

  const latitude = normalizeOptionalCoordinate(
    stop.latitude ?? stop.lat,
    index,
    "latitude",
    -90,
    90,
  );
  const longitude = normalizeOptionalCoordinate(
    stop.longitude ?? stop.lon,
    index,
    "longitude",
    -180,
    180,
  );

  if ((latitude === null) !== (longitude === null)) {
    throw new TripDataError(
      "INVALID_COORDINATES",
      `Stop ${index + 1} requires both latitude and longitude, or neither.`,
    );
  }

  return {
    location: stop.location.trim(),
    layoverMinutes,
    latitude,
    longitude,
    departureTime: normalizeTimestamp(
      stop.departureTime,
      "INVALID_DEPARTURE_TIME",
      `Stop ${index + 1} departure time`,
    ),
    arrivalTime: normalizeTimestamp(
      stop.arrivalTime,
      "INVALID_ARRIVAL_TIME",
      `Stop ${index + 1} arrival time`,
    ),
  };
}

function normalizeOptionalCoordinate(value, index, label, min, max) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const coordinate = Number(value);

  if (!Number.isFinite(coordinate) || coordinate < min || coordinate > max) {
    throw new TripDataError(
      "INVALID_COORDINATES",
      `Stop ${index + 1} ${label} must be a number between ${min} and ${max}.`,
    );
  }

  return coordinate;
}

function normalizeTimestamp(value, code, label) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new TripDataError(code, `${label} is not a valid date.`);
    }

    return value.toISOString();
  }

  if (typeof value !== "string") {
    throw new TripDataError(code, `${label} must be an ISO timestamp.`);
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new TripDataError(code, `${label} is not a valid ISO timestamp.`);
  }

  return parsed.toISOString();
}

function mapTripRow(row) {
  return {
    id: row.id,
    deviceId: row.device_id,
    name: row.name ?? null,
    startLocation: row.start_location,
    finalDestination: row.final_destination,
    totalTime: row.total_time,
    transfersCount: row.transfers_count,
    selectedRouteOption: row.selected_route_option,
    startTime: row.start_time,
    endTime: row.end_time,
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
    latitude: row.latitude,
    longitude: row.longitude,
    departureTime: row.departure_time,
    arrivalTime: row.arrival_time,
  };
}

export async function getSavedTrips(deviceId, database = pool) {
  if (typeof deviceId !== "string" || !deviceId.trim()) {
    throw new TripDataError(
      "INVALID_DEVICE_ID",
      "Device ID is required.",
    );
  }

  const result = await database.query(
    `SELECT trips.*, bookmarks.name
    FROM trips
    LEFT JOIN LATERAL (
      SELECT name
      FROM bookmarks
      WHERE trip_id = trips.id
      ORDER BY saved_at DESC, id DESC
      LIMIT 1
    ) AS bookmarks ON TRUE
    WHERE trips.device_id = $1
    ORDER BY trips.created_at DESC, trips.id DESC`,
    [deviceId.trim()],
  );

  const trips = await Promise.all(
    result.rows.map(async (row) => {
      const stopsResult = await database.query(
        `SELECT *
        FROM trip_stops
        WHERE trip_id = $1
        ORDER BY stop_order ASC`,
        [row.id],
      );

      return {
        ...mapTripRow(row),
        stops: stopsResult.rows.map(mapStopRow),
      };
    }),
  );
  return trips;
}

export async function deleteTrip(tripId, deviceId, database = pool) {
  const normalizedTripId = Number(tripId);

  if (!Number.isSafeInteger(normalizedTripId) || normalizedTripId < 1) {
    throw new TripDataError(
      "INVALID_TRIP_ID",
      "Trip ID must be a positive integer.",
    );
  }

  if (typeof deviceId !== "string" || !deviceId.trim()) {
    throw new TripDataError(
      "INVALID_DEVICE_ID",
      "Device ID is required.",
    );
  }

  const result = await database.query(
    `DELETE FROM trips
     WHERE id = $1 AND device_id = $2
     RETURNING id`,
    [normalizedTripId, deviceId.trim()],
  );

  return result.rows.length > 0;
}

