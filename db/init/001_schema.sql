CREATE TABLE request_types (
    code      TEXT PRIMARY KEY,
    label     TEXT NOT NULL,
    is_threat BOOLEAN NOT NULL,
    severity  SMALLINT NOT NULL DEFAULT 0 CHECK (severity BETWEEN 0 AND 4)
);

INSERT INTO request_types (code, label, is_threat, severity) VALUES
    ('normal',  'Normal traffic',         false, 0),
    ('sqli',    'SQL injection',          true,  3),
    ('xss',     'Cross-site scripting',   true,  3),
    ('anomaly', 'Anomalous request (ML)', true,  2);

CREATE TYPE request_decision AS ENUM ('allow', 'block', 'monitor');

CREATE TABLE request_events (
    id            BIGSERIAL PRIMARY KEY,
    occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    request_type  TEXT NOT NULL REFERENCES request_types(code),
    decision      request_decision,
    processing_ms DOUBLE PRECISION NOT NULL CHECK (processing_ms >= 0),
    anomaly_score REAL,
    http_method   TEXT,
    path          TEXT
);

CREATE INDEX idx_events_time          ON request_events (occurred_at DESC);
CREATE INDEX idx_events_type_time     ON request_events (request_type, occurred_at DESC);
CREATE INDEX idx_events_decision_time ON request_events (decision, occurred_at DESC);

CREATE VIEW events_enriched AS
SELECT e.id,
       e.occurred_at,
       e.request_type AS type_code,
       t.label        AS type_label,
       t.is_threat,
       t.severity,
       e.decision,
       e.processing_ms,
       e.anomaly_score,
       e.http_method,
       e.path
FROM request_events e
JOIN request_types t ON t.code = e.request_type;