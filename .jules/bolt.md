## 2026-06-24 - [Backend] Consolidating N+1 queries with jsonb_agg
**Learning:** The dashboard and kitchen views poll the `getOrders` endpoint every 3 seconds. The original implementation used two separate database queries (orders + items), creating an N+1 pattern that increased latency and DB load under polling.
**Action:** Use PostgreSQL's `jsonb_agg` and `LEFT JOIN` to fetch related child records in a single round-trip. This offloads aggregation to the database and halves the number of queries for polling-heavy endpoints.
