import "dotenv/config";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

export const env = {
  port,
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === "true",

  transitousBaseUrl: process.env.TRANSITOUS_BASE_URL ?? "https://api.transitous.org/api",
  transitUserAgent: process.env.TRANSIT_USER_AGENT ?? "UnitedTransit/0.1.0 (mailto:unitedtransit.team@gmail.com)",

};

