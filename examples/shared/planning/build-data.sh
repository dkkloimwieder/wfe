#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to an empty PostgreSQL 19 database}"
cd "$(dirname "$0")"

sql() {
  psql -X -v ON_ERROR_STOP=1 -d "$DATABASE_URL" "$@"
}

for command in node psql wamn-mrp wamn-sched; do
  command -v "$command" > /dev/null
done
tables=$(sql -Atc "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')")
if [[ $tables != 0 ]]; then
  echo "Expected an empty database, found $tables tables." >&2
  exit 1
fi

tmp=$(mktemp -d)
trap 'rm -f "$tmp"/{inventory.sql,catalog.json,operations.json,mrp.json,scheduling.json}; rmdir "$tmp"' EXIT
node inventory.mjs > "$tmp/inventory.sql"
wamn-mrp migrate
wamn-mrp set-timezone America/Chicago
sql -v inventory_file="$tmp/inventory.sql" -f scenario.sql
sql -c "SELECT (SELECT count(*) FROM item) AS items, (SELECT count(*) FROM inventory) AS balances,
  (SELECT count(*) FROM sales_order) AS sales, (SELECT count(*) FROM purchase_order p
    JOIN purchase_order_status s ON s.id = p.status_id WHERE s.open) AS open_purchases,
  (SELECT count(*) FROM work_order) AS jobs, (SELECT count(*) FROM transfer_order) AS transfers,
  (SELECT count(*) FROM sched_resource WHERE active) AS active_resources"

snapshot=2026-12-08T11:00:00Z
echo 'MRP A'
wamn-mrp run --snapshot-at 2026-12-07T22:00:00Z --horizon-days 90

firm_order() {
  local planned firm
  planned=$(sql -At -v part="$1" -v kind="$2" <<'SQL'
SELECT p.id FROM mrp_planned_order p
JOIN item i ON i.id = p.item_id
JOIN mrp_planning_control c ON c.authoritative_run_id = p.mrp_run_id
WHERE i.number = :'part' AND p.order_type = :'kind' AND p.trigger_type = 'mrp_shortage'
  AND (i.number <> 'BRK-240' OR (p.quantity BETWEEN 200 AND 400 AND EXISTS (
      SELECT 1 FROM mrp_supply s
      JOIN mrp_pegging g ON g.supply_id = s.id AND g.mrp_run_id = s.mrp_run_id
      JOIN mrp_requirement r ON r.id = g.requirement_id AND r.mrp_run_id = g.mrp_run_id
      WHERE s.planned_order_id = p.id AND s.mrp_run_id = p.mrp_run_id
        AND (r.demand_sales_order_line_id IS NOT NULL OR r.demand_sales_order_line_release_id IS NOT NULL)
        AND g.pegged_qty >= 200
  )))
ORDER BY p.release_date, p.receipt_date, p.quantity DESC, p.id LIMIT 1;
SQL
  )
  if [[ -z $planned ]]; then
    echo "Run A has no $2 proposal for $1." >&2
    exit 1
  fi
  wamn-mrp firm "$planned"
  if [[ $3 == convert ]]; then
    firm=$(sql -Atc "SELECT id FROM mrp_firm_planned_order WHERE origin_planned_order_id = '$planned'")
    wamn-mrp convert "$firm"
  fi
}

firm_order BRK-240 work convert
firm_order FST-100 purchase convert
firm_order BRK-200 work keep
firm_order FST-120 transfer keep
sql -f after-first-run.sql
sql -c "SELECT f.status, i.number, f.order_type, trim_scale(f.quantity) AS qty,
    coalesce(w.number, p.number) AS converted_order
  FROM mrp_firm_planned_order f JOIN item i ON i.id = f.item_id
  LEFT JOIN work_order w ON w.id = f.converted_work_order_id
  LEFT JOIN purchase_order p ON p.id = f.converted_purchase_order_id ORDER BY 1, 2"
sql -c 'SELECT status, count(*) FROM mrp_firm_planned_order GROUP BY status'

echo 'MRP B'
wamn-mrp run --snapshot-at "$snapshot" --horizon-days 90
run_b=$(sql -Atc "SELECT id FROM mrp_run WHERE status = 'published' AND snapshot_at = '$snapshot'")
: "${run_b:?MRP B was not published}"
echo 'Two-week MRP simulation'
wamn-mrp simulate --snapshot-at "$snapshot" --horizon-days 14
sql -c "SELECT action_type, count(*) FROM mrp_action_message
  WHERE mrp_run_id = '$run_b' GROUP BY action_type ORDER BY action_type"

schedule=(wamn-sched run --mrp-run "$run_b" --snapshot-at "$snapshot" --horizon-days 63)
echo 'Finite schedule'
"${schedule[@]}"
echo 'Infinite capacity simulation'
"${schedule[@]}" --simulation --capacity-mode infinite
echo 'Finite critical ratio simulation'
"${schedule[@]}" --simulation --priority-policy critical_ratio
sql -c "SELECT r.capacity_mode, r.priority_policy, m.exception_type, count(*)
  FROM sched_run r JOIN sched_exception_message m ON m.sched_run_id = r.id
  GROUP BY 1, 2, 3 ORDER BY 1, 2, 3"

sql -qAt -v catalog="$tmp/catalog.json" -v operations="$tmp/operations.json" \
  -v mrp="$tmp/mrp.json" -v scheduling="$tmp/scheduling.json" -f export.sql
mkdir -p data
mv "$tmp"/*.json data/
wc -c data/{catalog,operations,mrp,scheduling}.json

sql -v run_b="$run_b" <<'SQL'
\echo 'Published MRP proposals'
SELECT i.number, p.order_type, p.trigger_type, count(*) AS orders,
       trim_scale(min(p.quantity)) AS min_qty, trim_scale(max(p.quantity)) AS max_qty,
       count(*) FILTER (WHERE s.priority > 1) AS alternate_source
FROM mrp_planned_order p JOIN item i ON i.id = p.item_id JOIN item_source s ON s.id = p.item_source_id
WHERE p.mrp_run_id = :'run_b'
GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

\echo 'Order finishes by schedule'
SELECT r.capacity_mode, r.priority_policy, count(DISTINCT m.sched_order_id) AS late_orders,
       count(DISTINCT o.id) AS total_orders
FROM sched_run r JOIN sched_order o ON o.sched_run_id = r.id
LEFT JOIN sched_exception_message m ON m.sched_order_id = o.id AND m.exception_type = 'late_finish'
GROUP BY 1, 2 ORDER BY 1, 2;

\echo 'Load and capacity on days with bookings. Infinite schedules book groups.'
WITH targets AS (
    SELECT r.id, r.capacity_mode, r.priority_policy, x.code, x.id AS resource_id, NULL::uuid AS group_id
    FROM sched_run r CROSS JOIN sched_resource x WHERE r.capacity_mode = 'finite'
    UNION ALL
    SELECT r.id, r.capacity_mode, r.priority_policy, g.code, NULL, g.id
    FROM sched_run r CROSS JOIN sched_resource_group g WHERE r.capacity_mode = 'infinite'
)
SELECT t.capacity_mode, t.priority_policy, t.code, count(l.id) AS loaded_days,
       round(coalesce(sum(l.load_s), 0) / 3600, 1) AS load_hours,
       round(sum(l.capacity_s) / 3600, 1) AS capacity_hours
FROM targets t LEFT JOIN sched_capacity_load l ON l.sched_run_id = t.id
    AND (l.resource_id = t.resource_id OR l.group_id = t.group_id)
GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

\echo 'Unscheduled operations'
SELECT r.capacity_mode, r.priority_policy, coalesce(w.number, o.durable_key) AS order_ref,
       i.number AS item, trim_scale(o.qty) AS qty, coalesce(j.number, b.number) AS operation, a.status_reason
FROM sched_operation_schedule a JOIN sched_run r ON r.id = a.sched_run_id
JOIN sched_order o ON o.id = a.sched_order_id JOIN item i ON i.id = o.item_id
LEFT JOIN work_order w ON w.id = o.work_order_id
LEFT JOIN work_order_operation j ON j.id = a.work_order_operation_id
LEFT JOIN bom_operation b ON b.id = a.bom_operation_id
WHERE a.status = 'unscheduled'
ORDER BY 1, 2, 3, a.line_number;
SQL
