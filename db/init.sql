CREATE TABLE IF NOT EXISTS request_events (
    id            BIGSERIAL PRIMARY KEY,
    occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    request_type  TEXT NOT NULL,
    processing_ms DOUBLE PRECISION NOT NULL CHECK (processing_ms >= 0),
    decision      TEXT CHECK (decision IN ('allow', 'block', 'monitor'))
);

CREATE INDEX IF NOT EXISTS idx_request_events_time
    ON request_events (occurred_at DESC);

-- Dev passwords: change them on any shared server
CREATE ROLE detector_writer LOGIN PASSWORD 'change_me_writer';
CREATE ROLE dashboard_reader LOGIN PASSWORD 'change_me_reader';

GRANT CONNECT ON DATABASE waf TO detector_writer, dashboard_reader;
GRANT USAGE ON SCHEMA public TO detector_writer, dashboard_reader;
GRANT INSERT ON request_events TO detector_writer;
GRANT USAGE ON SEQUENCE request_events_id_seq TO detector_writer;
GRANT SELECT ON request_events TO dashboard_reader;