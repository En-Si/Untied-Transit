exports.up = (pgm) => {
  pgm.createTable("route_request_logs", {
    id: "id",
    requested_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
    status: {
      type: "varchar(20)",
      notNull: true,
    },
    duration_ms: {
      type: "integer",
    },
    error_code: {
      type: "varchar(100)",
    },
  });

  pgm.addConstraint("route_request_logs", "route_request_logs_status_check", {
    check: "status IN ('success', 'error')",
  });

  pgm.addConstraint(
    "route_request_logs",
    "route_request_logs_duration_ms_check",
    {
      check: "duration_ms IS NULL OR duration_ms >= 0",
    },
  );
};

exports.down = (pgm) => {
  pgm.dropTable("route_request_logs");
};
