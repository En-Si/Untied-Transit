function text(value) {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }

  if (value && typeof value.name === "string") {
    return value.name.trim();
  }

  return "";
}

function normalizedText(value) {
  return text(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function routeNumbers(value) {
  return new Set(
    text(value)
      .toLowerCase()
      .match(/\b\d+[a-z]?\b/g) || [],
  );
}

function alertRouteNumbers(alert) {
  const values = Array.isArray(alert?.routeNumbers)
    ? alert.routeNumbers
    : [];
  const numbers = new Set(values.map((value) => text(value).toLowerCase()).filter(Boolean));

  if (numbers.size === 0) {
    for (const number of routeNumbers(alert?.line)) {
      numbers.add(number);
    }
  }

  return numbers;
}

function routeType(value) {
  const valueText = normalizedText(value);

  if (valueText.includes("streetcar")) return "streetcar";
  if (valueText.includes("subway") || valueText.includes("metro") || valueText.includes("train")) return "subway";
  if (valueText.includes("bus")) return "bus";

  return "";
}

function matchingStop(alert, segment) {
  const alertStops = [alert?.stopStart, alert?.stopEnd]
    .map(normalizedText)
    .filter(Boolean);
  const segmentStops = [segment?.from, segment?.to]
    .map(normalizedText)
    .filter(Boolean);

  return alertStops.some((alertStop) =>
    segmentStops.some(
      (segmentStop) =>
        alertStop === segmentStop ||
        alertStop.includes(segmentStop) ||
        segmentStop.includes(alertStop),
    ),
  );
}

/**
 * Returns whether a normalized TTC alert applies to a route segment.
 *
 * TTC route identifiers are compared as complete numbers (for example, route
 * 1 does not match route 10). Stops are a fallback because alerts can be
 * station-specific or omit a route number.
 */
export function alertMatchesSegment(alert, segment) {
  if (!alert || !segment) return false;

  const alertNumbers = alertRouteNumbers(alert);
  const segmentNumbers = routeNumbers(
    [
      segment.transportType,
      segment.mode,
      segment.route,
      segment.routeShortName,
      segment.routeNumber,
      segment.line,
    ]
      .map(text)
      .filter(Boolean)
      .join(" "),
  );
  const alertKind = routeType(alert.routeType || alert.line);
  const segmentKind = routeType(
    [segment.transportType, segment.mode, segment.routeType].map(text).join(" "),
  );
  const routeMatches =
    alertNumbers.size > 0 &&
    [...alertNumbers].some((number) => segmentNumbers.has(number)) &&
    (!alertKind || !segmentKind || alertKind === segmentKind);

  return routeMatches || matchingStop(alert, segment);
}

export function findMatchingSegment(alert, segments) {
  if (!Array.isArray(segments)) return undefined;

  return segments.find((segment) => alertMatchesSegment(alert, segment));
}

export function alertsForItinerary(alerts, itinerary) {
  const segments = itinerary?.segments || itinerary?.legs || [];

  if (!Array.isArray(alerts) || !Array.isArray(segments)) return [];

  return alerts.filter((alert) => findMatchingSegment(alert, segments));
}
