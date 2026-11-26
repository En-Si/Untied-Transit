import { Router } from "express";
import { recordRouteRequest } from "../db/routeRequestLogRepository.js";
import {
  geocodeStop,
  planRoute,
  RoutingError,
  searchLocations,
} from "../services/routingService.js";

export const transitRouter = Router();

// Write one diagnostic row per plan request once the response has been sent.
// A logging failure is reported in the console but never changes the response.
function logPlanRequest(request, response, next) {
  const startedAt = performance.now();
  let errorCode = null;

  const originalJson = response.json.bind(response);
  response.json = (body) => {
    errorCode = body?.errorCode ?? null;
    return originalJson(body);
  };

  response.on("finish", () => {
    const record = request.app.locals.recordRouteRequest ?? recordRouteRequest;

    Promise.resolve()
      .then(() =>
        record({
          status: response.statusCode < 400 ? "success" : "error",
          durationMs: performance.now() - startedAt,
          errorCode,
        }),
      )
      .catch((error) => {
        console.warn("Could not write route request log:", error.message);
      });
  });

  next();
}

transitRouter.get("/suggest", async (request, response) => {
  const query = request.query.q;

  if (typeof query !== "string" || query.trim().length < 2) {
    return response.json({ suggestions: [] });
  }

  try {
    const suggestions = await searchLocations(query);

    return response.json({ suggestions });
  } catch (error) {
    console.error("Location suggestion lookup failed:", error);

    return response.json({ suggestions: [] });
  }
});

transitRouter.post("/plan", logPlanRequest, async (request, response) => {
  const { startingLocation, finalDestination, stops, departureTime: requestedDepartureTime } = request.body ?? {};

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

  if (requestedDepartureTime != null &&
    (typeof requestedDepartureTime !== "string" ||
      !requestedDepartureTime.trim() ||
      !Number.isFinite(Date.parse(requestedDepartureTime)))
  ) {
    return response.status(400).json({
      status: "error",
      errorCode: "INVALID_DEPARTURE_TIME",
      message: "Departure time must be a valid date and time.",
    });
  }

  const departureTime =
    requestedDepartureTime == null
      ? new Date().toISOString()
      : new Date(requestedDepartureTime).toISOString();

  try {
    const validStops = Array.isArray(stops)
    ? stops.filter(
      (stop) =>
        typeof stop?.location === "string" &&
        stop.location.trim() !== ""
      )
      : [];
      
    const hasStops = validStops.length > 0;

    if (!hasStops) {
      // 1. Original single-leg route logic (remains completely unchanged to ensure 100% stability).
      const from = await geocodeStop(startingLocation.trim());
      const to = await geocodeStop(finalDestination.trim());
      const itinerary = await planRoute(from, to, departureTime);

      return response.json({
        status: "ok",
        ...itinerary,
      });

    } else {
      // Clean up all intermediate stops and their layover times.
      const intermediateStops = validStops.map((stop) => ({
        location: stop.location.trim(),
        layoverMins: Number(stop.layoverDuration ?? 0),
      }));

      // Make sure every layover is a valid positive number or zero.
      const invalidLayover = intermediateStops.some(
        (stop) => !Number.isFinite(stop.layoverMins) || stop.layoverMins < 0
      );

      if (invalidLayover) {
        return response.status(400).json({
          status: "error",
          errorCode: "INVALID_LAYOVER_DURATION",
          message: "Layover duration must be zero or a positive number.",
        });
      }

      // Geocode the starting location, all intermediate stops, and the final destination.
      const from = await geocodeStop(startingLocation.trim());

      const geocodedStops = [];
      for (const stop of intermediateStops) {
        const coordinates = await geocodeStop(stop.location);

        geocodedStops.push({
          ...stop,
          coordinates,
        });
      }

      const to = await geocodeStop(finalDestination.trim());
      
      // Calculate each part of the trip in order.
      const calculateMultiStopItinerary = async (baseDepartureTime,optionIndex = 0) =>  {
        const combinedSegments = [];
        let totalTripMins = 0;
        let currentLocation = from;
        let currentDepartureTime = baseDepartureTime;

        // Route from the starting location through every intermediate stop.
        for (const stop of geocodedStops) {
          const routeResult = await planRoute(
            currentLocation,
            stop.coordinates,
            currentDepartureTime
          );

          // Use the requested real Transitous route option. Fallback to the first option if another option is unavailable.
          const leg =
            routeResult.itineraries?.[optionIndex] ??
            routeResult.itineraries?.[0] ??
            routeResult;

          const legMins = parseInt(leg.totalTime, 10) || 0;

          combinedSegments.push(...(leg.segments || []));
          totalTripMins += legMins;

          // Move the time forward by the travel time and layover.
          const arrivalTime =
            new Date(currentDepartureTime).getTime() + legMins * 60 * 1000;

          const nextDepartureTime =
            arrivalTime + stop.layoverMins * 60 * 1000;

          // Add the layover to the itinerary.
          if (stop.layoverMins > 0) {
            combinedSegments.push({
              from: stop.location,
              to: stop.location,
              transportType: `Layover / Stopover (${stop.layoverMins} mins)`,
              duration: `${stop.layoverMins} mins`,
            });

            totalTripMins += stop.layoverMins;
          }

          currentLocation = stop.coordinates;
          currentDepartureTime = new Date(nextDepartureTime).toISOString();
        }

        // Route from the last intermediate stop to the final destination.
        const finalRouteResult = await planRoute(
          currentLocation,
          to,
          currentDepartureTime
        );

        const finalLeg =
          finalRouteResult.itineraries?.[optionIndex] ??
          finalRouteResult.itineraries?.[0] ??
          finalRouteResult;

        const finalLegMins = parseInt(finalLeg.totalTime, 10) || 0;

        combinedSegments.push(...(finalLeg.segments || []));
        totalTripMins += finalLegMins;

        // Count vehicle changes while ignoring walking and layovers.
        const transitSegments = combinedSegments.filter((segment) => {
          const type = (segment.transportType || "").toLowerCase();

          return (
            !type.includes("walk") &&
            !type.includes("layover") &&
            !type.includes("stopover")
          );
        });

        let transfersCount =
          transitSegments.length > 1 ? transitSegments.length - 1 : 0;

        for (let i = 0; i < transitSegments.length - 1; i++) {
          if (
            transitSegments[i].transportType ===
            transitSegments[i + 1].transportType
          ) {
            transfersCount = Math.max(0, transfersCount - 1);
          }
        }

        return {
          totalTime: `${totalTripMins} mins`,
          transfersCount,
          segments: combinedSegments,
        };
      };
      
      // Calculate two complete trip options using real Transitous routes.
      const option1 = await calculateMultiStopItinerary(
        departureTime,
        0
      );

      const option2 = await calculateMultiStopItinerary(
        departureTime,
        1
      );

      return response.json({
        status: "ok",
        itineraries: [option1, option2],
        ...option1,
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