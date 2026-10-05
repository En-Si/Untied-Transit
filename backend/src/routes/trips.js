import { Router } from "express";

import {
  getTripById,
  saveTrip,
  TripDataError,
} from "../db/tripRepository.js";

export const tripsRouter = Router();

tripsRouter.post("/", async (request, response) => {
  try {
    const savedTrip = await saveTrip({
      ...request.body,
      startLocation:
        request.body?.startLocation ?? request.body?.startingLocation,
    });

    return response.status(201).json({
      status: "ok",
      trip: savedTrip,
    });
  } catch (error) {
    if (error instanceof TripDataError) {
      return response.status(400).json({
        status: "error",
        errorCode: error.code,
        message: error.message,
      });
    }

    console.error("Failed to save trip:", error);

    return response.status(500).json({
      status: "error",
      errorCode: "TRIP_SAVE_FAILED",
      message: "The trip could not be saved.",
    });
  }
});

tripsRouter.get("/:tripId", async (request, response) => {
  try {
    const trip = await getTripById(request.params.tripId);

    if (!trip) {
      return response.status(404).json({
        status: "error",
        errorCode: "TRIP_NOT_FOUND",
        message: "Trip not found.",
      });
    }

    return response.json({
      status: "ok",
      trip,
    });
  } catch (error) {
    if (error instanceof TripDataError) {
      return response.status(400).json({
        status: "error",
        errorCode: error.code,
        message: error.message,
      });
    }

    console.error("Failed to retrieve trip:", error);

    return response.status(500).json({
      status: "error",
      errorCode: "TRIP_RETRIEVAL_FAILED",
      message: "The trip could not be retrieved.",
    });
  }
});
