-- Dev passwords: change them on any shared server
CREATE ROLE detector_writer LOGIN PASSWORD 'change_me_writer';
CREATE ROLE dashboard_reader LOGIN PASSWORD 'change_me_reader';

GRANT CONNECT ON DATABASE waf TO detector_writer, dashboard_reader;
GRANT USAGE ON SCHEMA public TO detector_writer, dashboard_reader;

GRANT INSERT ON request_events TO detector_writer;
GRANT USAGE ON SEQUENCE request_events_id_seq TO detector_writer;

GRANT SELECT ON request_events, request_types, events_enriched TO dashboard_reader;