# Setup and connection test

Goal: connect the detection engine's logging module to the PostgreSQL database and check that events are stored.

## 0. Requirements

- Docker Desktop (running)
- Python 3.10+
- A terminal open in the repository root

## 1. Start the database

```bash
docker compose up -d
docker compose ps
```

`postgres` must be running.

## 2. Check the schema

```bash
docker compose exec postgres psql -U waf -d waf -c "SELECT * FROM request_types;"
```

Expected: `normal`, `sqli`, `xss`, `anomaly`.

## 3. Python environment

```bash
cd integration
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Set the password in `.env` (macOS command, otherwise edit the file by hand):

```bash
sed -i '' 's/CHANGE_ME/change_me_writer/' .env
```

`.env` must contain:

```
DATABASE_URL=postgresql://detector_writer:change_me_writer@localhost:5432/waf
```

## 4. Smoke test

```bash
python smoke_test.py
```

Expected: `OK: inserted one test event.`

## 5. Check the row

```bash
cd ..
docker compose exec postgres psql -U waf -d waf -c "SELECT * FROM request_events ORDER BY id DESC LIMIT 3;"
cd integration
```

Expected: a row with path `/smoke-test`.

## 6. Test telemetry.py

```bash
python -c "from dotenv import load_dotenv; load_dotenv(); import telemetry; telemetry.log_event('sqli', 3.2, 'block', 0.87, 'POST', '/rest/user/login'); print('sent')"
```

Expected: `sent`.

Then repeat the query from step 5. Expected: a new `sqli` row with `processing_ms` 3.2, `anomaly_score` 0.87, method `POST` and path `/rest/user/login`.
