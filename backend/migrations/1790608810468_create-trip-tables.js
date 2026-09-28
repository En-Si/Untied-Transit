export const up = (pgm) => {
  pgm.createTable("trips", {
    id: "id",
    device_id: { type: "varchar(64)" },
    start_location: { type: "varchar(255)", notNull: true },
    final_destination: { type: "varchar(255)", notNull: true },
    total_time: { type: "varchar(32)" },
    transfers_count: { type: "integer", default: 0 },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
  });

  pgm.createTable("trip_stops", {
    id: "id",
    trip_id: {
      type: "integer",
      notNull: true,
      references: "trips",
      onDelete: "CASCADE",
    },
    stop_order: { type: "integer", notNull: true },
    location: { type: "varchar(255)", notNull: true },
    layover_minutes: { type: "integer", default: 0 },
  });

  pgm.createTable("bookmarks", {
    id: "id",
    trip_id: {
      type: "integer",
      notNull: true,
      references: "trips",
      onDelete: "CASCADE",
    },
    name: { type: "varchar(255)", notNull: true },
    saved_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
  });
};


export const down = (pgm) => {
  pgm.dropTable("bookmarks");
  pgm.dropTable("trip_stops");
  pgm.dropTable("trips");
};
