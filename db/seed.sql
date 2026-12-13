TRUNCATE request_events RESTART IDENTITY;

INSERT INTO request_events
    (occurred_at, request_type, decision, processing_ms, anomaly_score, http_method, path)
SELECT
    ts,
    t,
    (CASE WHEN t = 'normal' THEN 'allow'
          WHEN random() < 0.9 THEN 'block'
          ELSE 'monitor' END)::request_decision,
    round((CASE t WHEN 'normal'  THEN 1 + random() * 6
                  WHEN 'anomaly' THEN 8 + random() * 25
                  ELSE 2 + random() * 10 END)::numeric, 2),
    CASE t WHEN 'normal'  THEN random() * 0.4
           WHEN 'anomaly' THEN 0.6 + random() * 0.4
           ELSE 0.3 + random() * 0.5 END,
    (ARRAY['GET','GET','GET','POST','PUT'])[1 + floor(random() * 5)::int],
    (ARRAY['/rest/products/search','/api/Users','/rest/user/login',
           '/api/BasketItems','/rest/basket/1'])[1 + floor(random() * 5)::int]
FROM (
    SELECT now() - random() * interval '7 days' AS ts,
           (ARRAY['normal','normal','normal','normal','normal','normal',
                  'sqli','xss','anomaly'])[1 + floor(random() * 9)::int] AS t
    FROM generate_series(1, 20000)
) s;