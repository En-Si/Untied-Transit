import cors from "cors";
import express from "express";

import { healthRouter } from "./routes/health.js";
import { transitRouter } from "./routes/transit.js"; 
import { tripsRouter } from "./routes/trips.js";

export const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.use("/api/health", healthRouter);
app.use("/api/transit", transitRouter); 
app.use("/api/trips", tripsRouter);

app.use((_request, response) => {
  response.status(404).json({
    status: "error",
    message: "Route not found.",
  });
});

app.use((error, _request, response, _next) => {
  console.error("Unhandled request error:", error);

  response.status(500).json({
    status: "error",
    message: "Internal server error.",
  });
});