import { Router } from "express";
import {
  geocodeStop,
  planRoute,
  RoutingError,
} from "../services/routingService.js";

export const transitRouter = Router();

transitRouter.post("/plan", async (request, response) => {
  const { startingLocation, finalDestination, stops } = request.body ?? {};

  // Ensure both starting location and final destination are provided.
  if (
    typeof startingLocation !== "string" ||
    startingLocation.trim() === "" ||
    typeof finalDestination !== "string" ||
    finalDestination.trim() === ""
  ) {
    return response.status(400).json({
      status: "error",
      errorCode: "INVALID_REQUEST",
      message: "Starting location and final destination are required.",
    });
  }

  try {
    // Check whether the frontend provided a valid intermediate stop and dynamic layover time.
    const hasStops =
      Array.isArray(stops) &&
      stops.length > 0 &&
      typeof stops[0]?.location === "string" &&
      stops[0].location.trim() !== "";

    if (!hasStops) {
      // 1. Original single-leg route logic (remains completely unchanged to ensure 100% stability).
      const from = await geocodeStop(startingLocation.trim());
      const to = await geocodeStop(finalDestination.trim());
      const departureTime = new Date().toISOString();

      const itinerary = await planRoute(from, to, departureTime);

      return response.json({
        status: "ok",
        ...itinerary,
      });
    } else {
      // 2. Multi-stop route logic with dynamic layover time.
      const stopItem = stops[0];
      const stopLocation = stopItem.location.trim();
      // Retrieve the dynamic layover duration in minutes provided by the user; default to 0 if not specified.
      const layoverMins = Number(stopItem.layoverDuration ?? 0);

      if (!Number.isFinite(layoverMins) || layoverMins < 0) {
        return response.status(400).json({
          status: "error",
          errorCode: "INVALID_LAYOVER_DURATION",
          message: "Layover duration must be zero or a positive number.",
        });
      }

      // Geocoding: Retrieve geographic coordinates for the starting location, intermediate stop, and final destination.
      const from = await geocodeStop(startingLocation.trim());
      const stopCoord = await geocodeStop(stopLocation);
      const to = await geocodeStop(finalDestination.trim());

      const initialDepartureTime = new Date().toISOString();

      // Leg 1: Starting location -> Intermediate stop.
      const leg1 = await planRoute(from, stopCoord, initialDepartureTime);
      const leg1Mins = parseInt(leg1.totalTime) || 0;

      // Dynamically calculate the new departure time from the stop:
      // Initial departure time + Leg 1 duration + User-defined layover duration (in minutes).
      const totalMinutesBeforeNextLeg = leg1Mins + layoverMins;
      const nextDepartureTime = new Date(
        new Date(initialDepartureTime).getTime() + totalMinutesBeforeNextLeg * 60 * 1000
      ).toISOString();

      // Leg 2: Intermediate stop -> Final destination (using the updated departure time).
      const leg2 = await planRoute(stopCoord, to, nextDepartureTime);
      const leg2Mins = parseInt(leg2.totalTime) || 0;

      // Extract the precise departure time of the first vehicle in the second leg safely.
      const firstLegOfLeg2 = leg2.segments && leg2.segments.length > 0 ? leg2.segments[0] : null;
      const nextVehicleDepartureTime = firstLegOfLeg2?.departureTime || nextDepartureTime;

      // Format the departure time into a readable local time string (e.g., HH:MM AM/PM).
      const formattedNextVehicleTime = new Date(nextVehicleDepartureTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      });

      // Combine total trip duration and total transfers across both legs.
      const totalTripMins = leg1Mins + layoverMins + leg2Mins;
      const totalTransfers = (leg1.transfersCount || 0) + (leg2.transfersCount || 0);

      // Combine all route segments and explicitly insert the layover segment in the middle, including the next vehicle prediction.
      const combinedSegments = [
        ...(leg1.segments || []),
        {
          from: stopLocation,
          to: stopLocation,
          transportType: `Layover / Stopover (${layoverMins} mins)`,
          duration: `${layoverMins} mins`,
          // Attach the predicted next vehicle information directly to the layover segment for frontend consumption.
          nextVehicleInfo: `Next vehicle departing at ${formattedNextVehicleTime}`
        },
        ...(leg2.segments || []),
      ];

      return response.json({
        status: "ok",
        totalTime: `${totalTripMins} mins`,
        transfersCount: totalTransfers,
        nextVehicleDepartureTime: nextVehicleDepartureTime, // Expose raw timestamp field for advanced frontend usage.
        segments: combinedSegments,
      });
    }
  } catch (error) {
    const status = error instanceof RoutingError ? error.httpStatus : 502;
    const errorCode =
      error instanceof RoutingError
        ? error.code
        : "ROUTING_PROVIDER_UNAVAILABLE";
    const message =
      error instanceof RoutingError
        ? error.message
        : "Transit route lookup failed.";

    if (status >= 500) {
      console.error("Transit route lookup failed:", error);
    }

    return response.status(status).json({
      status: "error",
      errorCode,
      message,
    });
  }
});