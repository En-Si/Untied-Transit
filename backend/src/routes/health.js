import { Router } from "express";

import { pool } from "../db/pool.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  response.json({
    status: "ok",
    service: "united-transit-backend",
  });
});

healthRouter.get("/db", async (_request, response) => {
  try {
    const result = await pool.query("SELECT NOW() AS server_time");

    response.json({
      status: "ok",
      database: "connected",
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error("PostgreSQL health check failed:", error);

    response.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});
