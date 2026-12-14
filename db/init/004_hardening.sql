-- Lets us revoke old sessions when a password changes
ALTER TABLE admin_users
    ADD COLUMN password_changed_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Append-only audit log
CREATE TABLE audit_log (
    id         BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    username   TEXT,
    action     TEXT NOT NULL CHECK (action IN
                 ('login_success', 'login_failed', 'logout', 'password_changed', 'export')),
    detail     TEXT
);

CREATE INDEX idx_audit_time ON audit_log (created_at DESC);
CREATE INDEX idx_audit_user_time ON audit_log (lower(username), created_at DESC);

-- The dashboard now connects as its own role (dev password: change on any shared server)
CREATE ROLE dashboard_app LOGIN PASSWORD 'change_me_app';

GRANT CONNECT ON DATABASE waf TO dashboard_app;
GRANT USAGE ON SCHEMA public TO dashboard_app;
GRANT SELECT ON request_events, request_types, events_enriched, admin_users TO dashboard_app;
GRANT UPDATE (password_hash, password_changed_at) ON admin_users TO dashboard_app;
GRANT SELECT, INSERT ON audit_log TO dashboard_app;
GRANT USAGE ON SEQUENCE audit_log_id_seq TO dashboard_app;