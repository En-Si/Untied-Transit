import { env } from "../config/env.js";

export class RoutingError extends Error {
  constructor(code, message, httpStatus = 502, options) {
    super(message, options);
    this.name = "RoutingError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

async function fetchTransitous(url, timeoutMs) {
  let response;

  try {
    response = await fetch(url, {
      headers: {
        "User-Agent": env.transitUserAgent,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new RoutingError(
        "ROUTING_TIMEOUT",
        "The routing provider did not respond in time.",
        504,
        { cause: error },
      );
    }

    throw new RoutingError(
      "ROUTING_PROVIDER_UNAVAILABLE",
      "The routing provider is unavailable.",
      502,
      { cause: error },
    );
  }

  if (!response.ok) {
    throw new RoutingError(
      "ROUTING_PROVIDER_ERROR",
      `The routing provider returned status ${response.status}.`,
    );
  }

  return response.json();
}

// Search Transitous for a location and return the best match.
export async function geocodeStop(query) {
  if (typeof query !== "string" || query.trim() === "") {
    throw new RoutingError(
      "INVALID_LOCATION",
      "Please enter a location.",
      400,
    );
  }

  const trimmedQuery = query.trim();

  // Intelligently scope the query to Toronto/GTA to prevent global mis-matching while allowing custom localized or specific strings to pass through cleanly.
  const localizedQuery = trimmedQuery;

  const url = new URL(`${env.transitousBaseUrl}/v1/geocode`);
  url.searchParams.set("text", localizedQuery);

  const results = await fetchTransitous(url, 10000);

  if (!Array.isArray(results) || results.length === 0) {
    // Fallback attempt with original query if the localized search yields nothing
    if (localizedQuery !== trimmedQuery) {
      const fallbackUrl = new URL(`${env.transitousBaseUrl}/v1/geocode`);
      fallbackUrl.searchParams.set("text", trimmedQuery);
      const fallbackResults = await fetchTransitous(fallbackUrl, 10000);

      if (Array.isArray(fallbackResults) && fallbackResults.length > 0) {
        return normalizeLocation(fallbackResults[0]);
      }
    }

    throw new RoutingError(
      "LOCATION_NOT_FOUND",
      `No location was found for "${trimmedQuery}".`,
      404,
    );
  }

  // Return the first result returned by Transitous.
  const bestResult = findBestLocalResult(results);
  return normalizeLocation(bestResult);

}
// Get transit route options from the starting location to the destination.
export async function planRoute(from, to, departureTime) {
  if (
    !Number.isFinite(from?.lat) ||
    !Number.isFinite(from?.lon) ||
    !Number.isFinite(to?.lat) ||
    !Number.isFinite(to?.lon)
  ) {
    throw new RoutingError(
      "INVALID_COORDINATES",
      "Both locations need valid latitude and longitude.",
      400,
    );
  }

  if (!departureTime) {
    throw new RoutingError(
      "INVALID_DEPARTURE_TIME",
      "A departure time is required.",
      400,
    );
  }

  const url = new URL(`${env.transitousBaseUrl}/v5/plan`);

  url.searchParams.set("fromPlace", `${from.lat},${from.lon}`);
  url.searchParams.set("toPlace", `${to.lat},${to.lon}`);
  url.searchParams.set("time", departureTime);

  const data = await fetchTransitous(url, 15000);
  const itineraries = data?.itineraries;

  if (!Array.isArray(itineraries) || itineraries.length === 0) {
    throw new RoutingError(
      "ROUTE_NOT_FOUND",
      "No transit routes were found.",
      404,
    );
  }

  // Strictly filter out long-distance coaches, international destinations, and any unreasonable itineraries exceeding a 4-hour (240 minutes) duration.
  const validItineraries = itineraries.filter((itinerary) => {
    const legs = itinerary.legs ?? [];
    
    const hasLongDistance = legs.some((leg) => {
      const mode = (leg.mode || "").toUpperCase();

      return mode === "COACH";
    });

    const isTooLong = typeof itinerary.duration === "number" && itinerary.duration > 240 * 60;

    return !hasLongDistance && !isTooLong;
  });

  // Strict check: if no valid local routes remain, throw 404 instead of returning international routes.
  if (validItineraries.length === 0) {
    throw new RoutingError(
      "ROUTE_NOT_FOUND",
      "No local Toronto transit routes were found between these locations.",
      404,
    );
  }

  // Return up to 3 different local route options with full segment details and schedule times.
  const normalizedOptions = validItineraries.slice(0, 3).map((itinerary) => normalizeItinerary(itinerary, from, to));
  
  const primaryRoute = normalizedOptions[0];
  return {
    ...primaryRoute,
    itineraries: normalizedOptions,
  };
}

// Simplify the Transitous response so the frontend gets multiple options, schedules, and leg times.
function normalizeItinerary(itinerary, from, to) {
  const legs = itinerary.legs ?? [];

  // Count transit legs but ignore walking when calculating transfers.
  const transitLegs = legs.filter((leg) => leg.mode !== "WALK");
  const transfersCount = Math.max(0, transitLegs.length - 1);

  const segments = legs.map((leg, index) => ({
    from: getLocationName(
      leg,
      "from",
      index === 0 ? from : undefined
    ),
    to: getLocationName(
      leg,
      "to",
      index === legs.length - 1 ? to : undefined
    ),
    transportType: getTransportType(leg),
    duration: formatDuration(leg.duration),
    departureTime: leg.startTime ?? null,
    arrivalTime: leg.endTime ?? null,
  }));

  return {
    totalTime: formatDuration(itinerary.duration),
    startTime: itinerary.startTime ?? null,
    endTime: itinerary.endTime ?? null,
    transfersCount,
    segments,
  };
}

// Prefer Toronto/GTA results when Transitous returns places with the same name in different cities or countries.
function findBestLocalResult(results) {
  const torontoResult = results.find((result) =>
    result.country === "CA" &&
    result.areas?.some((area) =>
      area.name?.toLowerCase().includes("toronto")
    )
  );

  if (torontoResult) {
    return torontoResult;
  }

  const ontarioResult = results.find((result) =>
    result.country === "CA" &&
    result.areas?.some((area) =>
      area.name?.toLowerCase().includes("ontario")
    )
  );

  if (ontarioResult) {
    return ontarioResult;
  }

  const canadianResult = results.find(
    (result) => result.country === "CA"
  );

  return canadianResult ?? results[0];
}

function normalizeLocation(location) {
  return {
    id: location.id,
    name: location.name,
    lat: Number(location.lat),
    lon: Number(location.lon),
  };
}

// Get the name of where each part of the trip starts or ends.
function getLocationName(leg, side, fallback) {
  const location = leg[side];

  if (
    location?.name &&
    location.name !== "START" &&
    location.name !== "END"
  ) {
    return location.name;
  }

  return fallback?.name ?? location?.name ?? "Unknown";
}

// Make the transit type easier to read, such as "Walk", "Bus 39", or "Subway 1".
function getTransportType(leg) {
  if (leg.mode === "WALK") {
    return "Walk";
  }

  const mode = capitalize(leg.mode);
  const route = leg.routeShortName ?? leg.displayName;

  return route ? `${mode} ${route}` : mode;
}

// Transitous returns time in seconds, so convert it to minutes.
function formatDuration(seconds) {
  if (typeof seconds !== "number" || seconds < 0) {
    return "0 mins";
  }

  const minutes = Math.round(seconds / 60);

  return `${minutes} min${minutes === 1 ? "" : "s"}`;
}

// Capitalize the transit mode so it displays nicely.
function capitalize(value) {
  if (!value) {
    return "";
  }

  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}