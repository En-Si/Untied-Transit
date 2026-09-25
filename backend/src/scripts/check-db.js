import { env } from "../config/env.js";
import { pool } from "../db/pool.js";

if (!env.databaseUrl) {
  console.error("DATABASE_URL is required. Copy .env.example to .env and update it.");
  process.exitCode = 1;
} else {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database_name, NOW() AS server_time",
    );

    console.log(
      `Connected to PostgreSQL database "${result.rows[0].database_name}" at ${result.rows[0].server_time.toISOString()}.`,
    );
  } catch (error) {
    console.error("Unable to connect to PostgreSQL:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
