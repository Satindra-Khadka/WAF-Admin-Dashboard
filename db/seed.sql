INSERT INTO request_events (occurred_at, request_type, processing_ms, decision)
SELECT ts, t, ms, CASE WHEN t = 'normal' THEN 'allow' ELSE 'block' END
FROM (
  SELECT now() - random() * interval '24 hours' AS ts,
         (ARRAY['normal','normal','normal','normal','sqli','xss','anomaly'])[1 + floor(random() * 7)::int] AS t,
         round((random() * 40 + 1)::numeric, 2) AS ms
  FROM generate_series(1, 500)
) s;