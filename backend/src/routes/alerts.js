import { Router } from "express";

export const alertsRouter = Router();

const TTC_LIVE_ALERTS_URL = "https://alerts.ttc.ca/api/alerts/live-alerts";

function classifyAlertType(effect = "", title = "", description = "") {
  const text = `${effect} ${title} ${description}`.toLowerCase();

  if (
    text.includes("accident") ||
    text.includes("collision") ||
    text.includes("emergency") ||
    text.includes("police")
  ) {
    return "accident";
  }

  if (
    text.includes("delay") ||
    text.includes("congestion") ||
    text.includes("traffic") ||
    text.includes("reduced_service") ||
    text.includes("significant_delays")
  ) {
    return "congestion";
  }

  if (text.includes("accessibility") || text.includes("elevator")) {
    return "accessibility";
  }

  return "construction";
}

function formatLineLabel(item) {
  const route = String(item.route || "").trim();
  const routeType = String(item.routeType || "").trim();

  if (!route) {
    return routeType || "TTC Notice";
  }

  if (routeType.toLowerCase() === "subway") {
    return `Line ${route}`;
  }

  if (routeType.toLowerCase() === "streetcar") {
    return `Streetcar ${route}`;
  }

  if (routeType.toLowerCase() === "bus") {
    return `Bus ${route}`;
  }

  if (route.includes(",")) {
    return `${routeType || "Routes"} ${route}`;
  }

  return routeType ? `${routeType} ${route}` : route;
}

function routeNumbersFrom(item) {
  return String(item.route || "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => /^\d+[A-Za-z]?$/.test(value));
}

function isCurrentlyActive(item) {
  const groups = item.activePeriodGroup;

  if (!Array.isArray(groups) || groups.length === 0) {
    return true;
  }

  return groups.some((group) =>
    String(group).toLowerCase().includes("current"),
  );
}

function normalizeAlert(item, index) {
  const title =
    item.headerText ||
    item.customHeaderText ||
    item.title ||
    item.effectDesc ||
    "TTC service alert";
  const description =
    item.description ||
    item.effectDesc ||
    [item.stopStart, item.stopEnd].filter(Boolean).join(" → ") ||
    "";

  return {
    id: String(item.id || `ttc-alert-${index}`),
    type: classifyAlertType(item.effect, title, description),
    line: formatLineLabel(item),
    routeNumbers: routeNumbersFrom(item),
    routeType: item.routeType || null,
    stopStart: item.stopStart || null,
    stopEnd: item.stopEnd || null,
    severity: item.severity || item.effect || "warning",
    effect: item.effect || null,
    title,
    description,
    lastUpdated: item.lastUpdated || null,
  };
}

function collectAlerts(payload) {
  const collections = [
    payload.routes,
    payload.accessibility,
    payload.siteWide,
    payload.siteWideCustom,
    payload.generalCustom,
  ];

  return collections
    .flatMap((items) => (Array.isArray(items) ? items : []))
    .filter(isCurrentlyActive)
    .map(normalizeAlert);
}

alertsRouter.get("/", async (_request, response) => {
  try {
    const upstream = await fetch(TTC_LIVE_ALERTS_URL, {
      headers: {
        Accept: "application/json",
        "User-Agent": "UnitedTransit/0.1.0 (mailto:unitedtransit.team@gmail.com)",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      throw new Error(`TTC alerts returned status ${upstream.status}.`);
    }

    const payload = await upstream.json();
    const alerts = collectAlerts(payload);

    return response.json({
      status: "ok",
      source: "ttc-live",
      live: true,
      lastUpdated: payload.lastUpdated || null,
      alerts,
    });
  } catch (error) {
    console.warn("Live TTC alerts fetch failed:", error.message);

    return response.status(503).json({
      status: "error",
      source: "unavailable",
      live: false,
      alerts: [],
      message: "Live TTC alerts are temporarily unavailable.",
    });
  }
});
