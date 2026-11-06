import { Router } from "express";

import {
  deleteTrip,
  getTripById,
  getSavedTrips,
  saveTrip,
  TripDataError,
} from "../db/tripRepository.js";

export const tripsRouter = Router();


tripsRouter.get("/", async (request, response) => {
  try {
    const trips = await getSavedTrips(request.query.deviceId);

    return response.json({
      status: "ok",
      trips,
    });
  } catch (error) {
    if (error instanceof TripDataError) {
      return response.status(400).json({
        status: "error",
        errorCode: error.code,
        message: error.message,
      });
    }

    console.error("Failed to retrieve saved trips:", error);

    return response.status(500).json({
      status: "error",
      errorCode: "TRIPS_RETRIEVAL_FAILED",
      message: "Saved trips could not be retrieved.",
    });
  }
});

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
    const trip = await getTripById(request.params.tripId, request.query.deviceId);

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

tripsRouter.delete("/:tripId", async (request, response) => {
  try {
    const deleted = await deleteTrip(
      request.params.tripId,
      request.query.deviceId,
    );

    if (!deleted) {
      return response.status(404).json({
        status: "error",
        errorCode: "TRIP_NOT_FOUND",
        message: "Trip not found.",
      });
    }

    return response.json({
      status: "ok",
      message: "Trip deleted successfully.",
    });
  } catch (error) {
    if (error instanceof TripDataError) {
      return response.status(400).json({
        status: "error",
        errorCode: error.code,
        message: error.message,
      });
    }

    console.error("Failed to delete trip:", error);

    return response.status(500).json({
      status: "error",
      errorCode: "TRIP_DELETE_FAILED",
      message: "The trip could not be deleted.",
    });
  }
});

