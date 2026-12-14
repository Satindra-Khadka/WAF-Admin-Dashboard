"""Checks that the detector_writer connection works. Run: python smoke_test.py"""
import os
import sys

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

import psycopg

url = os.environ.get("DATABASE_URL")
if not url:
    sys.exit("DATABASE_URL is not set (see .env.example)")

with psycopg.connect(url, connect_timeout=5) as conn:
    conn.execute(
        "INSERT INTO request_events "
        "(request_type, decision, processing_ms, anomaly_score, http_method, path) "
        "VALUES ('normal', 'allow', 1.5, 0.05, 'GET', '/smoke-test')"
    )
print("OK: inserted one test event. Check the dashboard Events page.")
