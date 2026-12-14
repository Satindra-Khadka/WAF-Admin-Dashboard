import logging
import os

from psycopg_pool import ConnectionPool

log = logging.getLogger("telemetry")

_pool = ConnectionPool(
    os.environ["DATABASE_URL"],   # the detector_writer connection string
    min_size=1,
    max_size=5,
    timeout=2,                    # wait at most 2 s for a free connection
    kwargs={"connect_timeout": 3},
    open=True,
)


def log_event(request_type, processing_ms, decision=None,
              anomaly_score=None, http_method=None, path=None):
    """Store one detection result. Never raises."""
    try:
        with _pool.connection() as conn:
            conn.execute(
                "INSERT INTO request_events "
                "(request_type, decision, processing_ms, anomaly_score, http_method, path) "
                "VALUES (%s, %s::request_decision, %s, %s, %s, %s)",
                (request_type, decision, processing_ms, anomaly_score, http_method, path),
            )
    except Exception:
        log.exception("could not store telemetry event")
