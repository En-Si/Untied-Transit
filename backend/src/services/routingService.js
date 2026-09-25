import { env } from "../config/env.js";

// Search Transitous for a location and return the best match.
export async function geocodeStop(query) {
  if (!query || typeof query !== "string") {
    throw new Error("Please enter a location.");
  }

  // Intelligently scope the query to Toronto/GTA to prevent global mis-matching
  // while allowing custom localized or specific strings to pass through cleanly.
  const lowerQuery = query.toLowerCase();
  const localizedQuery = 
    lowerQuery.includes("toronto") || 
    lowerQuery.includes("ontario") || 
    lowerQuery.includes("finch") || 
    lowerQuery.includes("seneca") || 
    lowerQuery.includes("station")
      ? query
      : `${query}, Toronto, ON`;

  const url = new URL(`${env.transitousBaseUrl}/v1/geocode`);
  url.searchParams.set("text", localizedQuery);

  const response = await fetch(url, {
    headers: {
      "User-Agent": env.transitUserAgent,
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(
      `Transitous geocode failed with status ${response.status}.`
    );
  }

  const results = await response.json();

  if (!Array.isArray(results) || results.length === 0) {
    // Fallback attempt with original query if the localized search yields nothing
    if (localizedQuery !== query) {
      const fallbackUrl = new URL(`${env.transitousBaseUrl}/v1/geocode`);
      fallbackUrl.searchParams.set("text", query);
      
      const fallbackResponse = await fetch(fallbackUrl, {
        headers: { "User-Agent": env.transitUserAgent },
        signal: AbortSignal.timeout(10000),
      });

      if (fallbackResponse.ok) {
        const fallbackResults = await fallbackResponse.json();
        if (Array.isArray(fallbackResults) && fallbackResults.length > 0) {
          const bestMatch = fallbackResults[0];
          return {
            id: bestMatch.id,
            name: bestMatch.name,
            lat: bestMatch.lat,
            lon: bestMatch.lon,
          };
        }
      }
    }

    throw new Error(`No location found for "${query}".`);
  }

  // For now, use the first result returned by Transitous.
  const bestMatch = results[0];

  return {
    id: bestMatch.id,
    name: bestMatch.name,
    lat: bestMatch.lat,
    lon: bestMatch.lon,
  };
}

// Get a transit route from the starting location to the destination.
export async function planRoute(from, to, departureTime) {
  if (!from?.lat || !from?.lon || !to?.lat || !to?.lon) {
    throw new Error("Both locations need latitude and longitude.");
  }

  if (!departureTime) {
    throw new Error("A departure time is required.");
  }

  const url = new URL(`${env.transitousBaseUrl}/v5/plan`);

  url.searchParams.set("fromPlace", `${from.lat},${from.lon}`);
  url.searchParams.set("toPlace", `${to.lat},${to.lon}`);
  url.searchParams.set("time", departureTime);

  const response = await fetch(url, {
    headers: {
      "User-Agent": env.transitUserAgent,
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Transitous route request failed with status ${response.status}.`
    );
  }

  const data = await response.json();
  const itineraries = data?.itineraries;

  if (!Array.isArray(itineraries) || itineraries.length === 0) {
    throw new Error("No transit routes were found.");
  }

  // Week 2 only needs one Start-to-Destination route, so we use the first itinerary.
  return normalizeItinerary(itineraries[0], from, to);
}

// Simplify the Transitous response so the frontend only gets the information it needs.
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
  }));

  return {
    totalTime: formatDuration(itinerary.duration),
    transfersCount,
    segments,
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