SET TIME ZONE 'UTC';
SET DateStyle = 'ISO, YMD';
SET client_encoding = 'UTF8';

-- Keep the database column names, including columns with only null values.
CREATE FUNCTION pg_temp.export_tables(tables regclass[]) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    source_table regclass;
    columns_sql text;
    filter_sql text;
    rows_json jsonb;
    result jsonb := '{}';
BEGIN
    FOREACH source_table IN ARRAY tables LOOP
        SELECT string_agg(
            CASE atttypid
                WHEN 'numeric'::regtype THEN format('trim_scale(%1$I)::text AS %1$I', attname)
                WHEN 'timestamptz'::regtype THEN
                    format('to_char(%1$I, ''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'') AS %1$I', attname)
                ELSE quote_ident(attname)
            END, ', ' ORDER BY attnum)
        INTO columns_sql
        FROM pg_attribute WHERE attrelid = source_table AND attnum > 0 AND NOT attisdropped;

        filter_sql := '';
        IF source_table = 'location'::regclass THEN
            filter_sql := 'WHERE site OR id IN (
                SELECT location_id FROM inventory
                UNION SELECT location_id FROM receipt_line
                UNION SELECT location_id FROM work_order_operation
                UNION SELECT location_id FROM bom_operation
            )';
        END IF;
        EXECUTE format('SELECT jsonb_agg(r ORDER BY r) FROM (SELECT %s FROM %s %s) r',
                       columns_sql, source_table, filter_sql) INTO rows_json;
        result := result || jsonb_build_object(source_table::text, coalesce(rows_json, '[]'::jsonb));
    END LOOP;
    RETURN result;
END;
$$;

BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_temp.export_tables(ARRAY[
    'system_setting', 'subsidiary_status', 'location_status', 'item_status',
    'work_center_status', 'vendor_status', 'customer_status', 'bom_status',
    'bom_revision_status', 'bom_operation_status', 'bom_operation_line_status', 'location_type',
    'demand_pool_type', 'demand_pool_status', 'allocation_type', 'allocation_status',
    'allocation_line_status', 'item_type', 'work_center_type', 'vendor_type', 'customer_type',
    'purchase_order_type', 'purchase_order_line_release_type', 'sales_order_type',
    'sales_order_line_release_type', 'transfer_order_type', 'bom_type', 'bom_operation_type',
    'work_order_type', 'work_order_operation_type', 'purchase_order_status',
    'purchase_order_line_status', 'sales_order_status', 'sales_order_line_status',
    'transfer_order_status', 'transfer_order_line_status', 'work_order_status',
    'purchase_order_line_release_status', 'sales_order_line_release_status',
    'work_order_operation_status', 'work_order_operation_line_status', 'receipt_type',
    'receipt_status', 'receipt_line_status', 'bom_operation_line_type',
    'work_order_operation_line_type', 'lot_status', 'inventory_type', 'inventory_status',
    'subsidiary', 'location', 'demand_pool', 'unit_of_measure_type', 'unit_of_measure',
    'operation_requirement', 'item', 'work_center', 'shift_calendar', 'shift_calendar_window',
    'shift_calendar_exception', 'work_center_shift_calendar', 'vendor', 'customer', 'bom',
    'bom_item', 'bom_site', 'bom_revision', 'bom_operation', 'bom_operation_line', 'calendar',
    'calendar_exception', 'location_calendar', 'vendor_calendar', 'item_planning_policy',
    'item_source', 'employee'
]::regclass[])
\g :catalog

SELECT pg_temp.export_tables(ARRAY[
    'purchase_order', 'purchase_order_line', 'purchase_order_line_release', 'sales_order',
    'sales_order_line', 'sales_order_line_release', 'transfer_order', 'transfer_order_line',
    'receipt', 'receipt_line', 'work_order', 'work_order_operation', 'work_order_operation_line',
    'lot', 'inventory', 'allocation', 'allocation_line', 'demand_forecast',
    'production_execution', 'production_execution_operation'
]::regclass[])
\g :operations

SELECT pg_temp.export_tables(ARRAY[
    'mrp_planning_control', 'mrp_firm_planned_order', 'mrp_firm_planned_order_line', 'mrp_run',
    'mrp_planned_order', 'mrp_supply', 'mrp_requirement', 'mrp_pegging', 'mrp_action_message'
]::regclass[])
\g :mrp

SELECT pg_temp.export_tables(ARRAY[
    'equipment', 'sched_site_policy', 'sched_resource', 'sched_resource_group',
    'sched_resource_group_member', 'sched_capability', 'sched_resource_capability',
    'sched_setup_family', 'sched_setup_matrix', 'sched_bom_operation_policy',
    'sched_bom_operation_resource_req', 'sched_bom_operation_req_capability',
    'sched_work_order_operation_policy', 'sched_work_order_operation_resource_req',
    'sched_work_order_operation_req_capability', 'sched_run', 'sched_planning_control',
    'sched_order', 'sched_operation_schedule', 'sched_resource_booking', 'sched_capacity_load',
    'sched_capacity_load_capability', 'sched_exception_message'
]::regclass[])
\g :scheduling

COMMIT;
