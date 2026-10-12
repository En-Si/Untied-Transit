export const up = (pgm) => {
  pgm.addColumns("trips", {
    selected_route_option: {
      type: "integer",
      notNull: true,
      default: 1,
    },
    start_time: { type: "timestamptz" },
    end_time: { type: "timestamptz" },
  });

  pgm.addConstraint("trips", "trips_selected_route_option_check", {
    check: "selected_route_option >= 1",
  });

  pgm.addConstraint("trips", "trips_transfers_count_check", {
    check: "transfers_count IS NULL OR transfers_count >= 0",
  });

  pgm.addConstraint("trips", "trips_time_range_check", {
    check: "start_time IS NULL OR end_time IS NULL OR end_time >= start_time",
  });

  pgm.addColumns("trip_stops", {
    latitude: { type: "double precision" },
    longitude: { type: "double precision" },
    departure_time: { type: "timestamptz" },
    arrival_time: { type: "timestamptz" },
  });

  pgm.addConstraint("trip_stops", "trip_stops_stop_order_check", {
    check: "stop_order >= 1",
  });

  pgm.addConstraint("trip_stops", "trip_stops_layover_minutes_check", {
    check: "layover_minutes IS NULL OR layover_minutes >= 0",
  });

  pgm.addConstraint("trip_stops", "trip_stops_latitude_check", {
    check: "latitude IS NULL OR (latitude >= -90 AND latitude <= 90)",
  });

  pgm.addConstraint("trip_stops", "trip_stops_longitude_check", {
    check: "longitude IS NULL OR (longitude >= -180 AND longitude <= 180)",
  });

  pgm.addConstraint("trip_stops", "trip_stops_coordinates_pair_check", {
    check:
      "(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)",
  });

  pgm.addConstraint("trip_stops", "trip_stops_time_range_check", {
    check:
      "arrival_time IS NULL OR departure_time IS NULL OR departure_time >= arrival_time",
  });

  pgm.addConstraint("trip_stops", "trip_stops_trip_id_stop_order_key", {
    unique: ["trip_id", "stop_order"],
  });

  pgm.createIndex("bookmarks", "trip_id");
};

export const down = (pgm) => {
  pgm.dropIndex("bookmarks", "trip_id");
  pgm.dropConstraint("trip_stops", "trip_stops_trip_id_stop_order_key");
  pgm.dropConstraint("trip_stops", "trip_stops_time_range_check");
  pgm.dropConstraint("trip_stops", "trip_stops_coordinates_pair_check");
  pgm.dropConstraint("trip_stops", "trip_stops_longitude_check");
  pgm.dropConstraint("trip_stops", "trip_stops_latitude_check");
  pgm.dropConstraint("trip_stops", "trip_stops_layover_minutes_check");
  pgm.dropConstraint("trip_stops", "trip_stops_stop_order_check");
  pgm.dropColumns("trip_stops", [
    "latitude",
    "longitude",
    "departure_time",
    "arrival_time",
  ]);
  pgm.dropConstraint("trips", "trips_time_range_check");
  pgm.dropConstraint("trips", "trips_transfers_count_check");
  pgm.dropConstraint("trips", "trips_selected_route_option_check");
  pgm.dropColumns("trips", [
    "selected_route_option",
    "start_time",
    "end_time",
  ]);
};
