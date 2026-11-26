import { pool } from "./pool.js";

const ALLOWED_STATUSES = new Set(["success", "error"]);

// Store one diagnostic row for a /api/transit/plan request.
export async function recordRouteRequest(
  { status, durationMs, errorCode = null },
  database = pool,
) {
  if (!ALLOWED_STATUSES.has(status)) {
    throw new TypeError("Route request log status must be success or error.");
  }

  const roundedDuration = Number.isFinite(durationMs)
    ? Math.max(0, Math.round(durationMs))
    : null;

  const result = await database.query(
    `INSERT INTO route_request_logs (status, duration_ms, error_code)
     VALUES ($1, $2, $3)
     RETURNING id, requested_at, status, duration_ms, error_code`,
    [status, roundedDuration, errorCode],
  );

  return result.rows[0];
}
