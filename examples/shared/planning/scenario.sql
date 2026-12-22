BEGIN;
SET LOCAL TIME ZONE 'America/Chicago';

CREATE TEMP TABLE sites (id uuid, number text, name text);
CREATE TEMP TABLE racks (id uuid, site_id uuid, number text, name text);
CREATE TEMP TABLE units (id uuid, name text);
CREATE TEMP TABLE parts (id uuid, number text, name text, unit text);
CREATE TEMP TABLE balances (id text, item_id uuid, location_id uuid, quantity numeric, uom_id uuid, status text);
CREATE TEMP TABLE deliveries (
    po text, received timestamptz, site_id uuid, rack_id uuid,
    line integer, item_id uuid, uom_id uuid, qty numeric
);
\i :inventory_file

INSERT INTO subsidiary (number, name, status_id)
VALUES ('WAMN', 'WAMN Industries', (SELECT id FROM subsidiary_status WHERE code = 'active'));

INSERT INTO location (id, subsidiary_id, number, name, type_id, site, site_location_id, status_id)
SELECT id, (SELECT id FROM subsidiary), number, name, (SELECT id FROM location_type WHERE code = 'site'),
       true, id, (SELECT id FROM location_status WHERE code = 'active')
FROM sites;

INSERT INTO location (id, subsidiary_id, number, name, type_id, parent_location_id, site_location_id, status_id)
SELECT id, (SELECT id FROM subsidiary), number, name, (SELECT id FROM location_type WHERE code = 'bin'),
       site_id, site_id, (SELECT id FROM location_status WHERE code = 'active')
FROM racks;

INSERT INTO unit_of_measure_type (code, name) VALUES ('count', 'Count'), ('mass', 'Mass');
INSERT INTO unit_of_measure (id, uom_type_id, code, name, symbol, base, conversion_rate)
SELECT u.id, t.id, m.unit, u.name, m.unit, true, 1
FROM (VALUES ('Each', 'ea', 'count'), ('Kilogram', 'kg', 'mass')) m(name, unit, family)
JOIN units u ON u.name = m.name JOIN unit_of_measure_type t ON t.code = m.family;

INSERT INTO item (id, number, name, uom_type_id, stock_uom_id, purchase_uom_id,
                  sales_uom_id, consumption_uom_id, type_id, status_id)
SELECT p.id, p.number, p.name, u.uom_type_id, u.id, u.id, u.id, u.id,
       (SELECT id FROM item_type WHERE code = 'inventory'), (SELECT id FROM item_status WHERE code = 'active')
FROM parts p JOIN unit_of_measure u ON u.code = p.unit;

INSERT INTO lot (id, item_id, expiration_at, status_id)
SELECT 'EP-0612', id, '2026-12-19 00:00', (SELECT id FROM lot_status WHERE code = 'active')
FROM item WHERE number = 'RSN-340';

INSERT INTO inventory (id, item_id, location_id, quantity, uom_id, type_id, status_id, lot_id)
SELECT id, item_id, location_id, quantity, uom_id, (SELECT id FROM inventory_type WHERE code = 'stock'),
       (SELECT id FROM inventory_status WHERE code = b.status),
       CASE WHEN id = 'INV-1006' THEN 'EP-0612' END
FROM balances b;

INSERT INTO vendor (number, name, type_id, status_id)
SELECT number, name, (SELECT id FROM vendor_type WHERE code = 'standard'),
       (SELECT id FROM vendor_status WHERE code = 'active')
FROM (VALUES ('V01', 'Mapleford Fasteners'), ('V02', 'Eastmere Steel'), ('V03', 'Brookhill Resins'),
             ('V04', 'Glenbank Hardware'), ('V05', 'Westvale Polymers')) v(number, name);

INSERT INTO customer (number, name, type_id, status_id)
SELECT number, name, (SELECT id FROM customer_type WHERE code = 'standard'),
       (SELECT id FROM customer_status WHERE code = 'active')
FROM (VALUES ('C01', 'Ridgemill Systems'), ('C02', 'Elmfield Storage'), ('C03', 'Pineway Fixtures'),
             ('C04', 'Graybrook Panels'), ('C05', 'Clearbank Cabinets'), ('C06', 'Millford Racking'),
             ('C07', 'Hartwell Enclosures'), ('C08', 'Oakstrand Equipment')) c(number, name);

-- The five receipts in the inventory history are already in the balances.
INSERT INTO purchase_order (number, subsidiary_id, site_location_id, vendor_id, issued_at, closed_at, type_id, status_id)
SELECT DISTINCT 'PO-' || d.po, (SELECT id FROM subsidiary), d.site_id, v.id, d.received - interval '14 days',
       d.received, (SELECT id FROM purchase_order_type WHERE code = 'standard'),
       (SELECT id FROM purchase_order_status WHERE code = 'closed')
FROM deliveries d JOIN (VALUES ('45192','V04'), ('45773','V05'), ('46218','V01'),
                              ('46820','V01'), ('47412','V04')) m(po, vendor) USING (po)
JOIN vendor v ON v.number = m.vendor;

INSERT INTO purchase_order_line (purchase_order_id, line_number, number, status_id, item_id, uom_id,
                                 ordered_quantity, received_quantity, promised_at, closed_at)
SELECT p.id, d.line, p.number || '-' || d.line, (SELECT id FROM purchase_order_line_status WHERE code = 'closed'),
       d.item_id, d.uom_id, d.qty, d.qty, d.received, d.received
FROM deliveries d JOIN purchase_order p ON p.number = 'PO-' || d.po;

INSERT INTO receipt (number, purchase_order_id, site_location_id, type_id, status_id, receipt_at)
SELECT 'RC-' || d.po, p.id, d.site_id, (SELECT id FROM receipt_type WHERE code = 'purchase'),
       (SELECT id FROM receipt_status WHERE code = 'posted'), d.received
FROM deliveries d JOIN purchase_order p ON p.number = 'PO-' || d.po WHERE d.line = 1;

INSERT INTO receipt_line (receipt_id, line_number, number, status_id, purchase_order_line_id,
                          received_quantity, uom_id, location_id)
SELECT r.id, d.line, r.number || '-' || d.line, (SELECT id FROM receipt_line_status WHERE code = 'posted'),
       l.id, d.qty, d.uom_id, d.rack_id
FROM deliveries d JOIN receipt r ON r.number = 'RC-' || d.po
JOIN purchase_order_line l ON l.purchase_order_id = r.purchase_order_id AND l.line_number = d.line;

INSERT INTO calendar (id, code, name, timezone)
VALUES (uuidv7(), 'PLANT', 'North production', 'America/Chicago'),
       (uuidv7(), 'TRADE', 'Distribution and suppliers', 'America/Chicago');
INSERT INTO calendar_exception (calendar_id, exception_date, working_day, reason)
SELECT c.id, d.day, false, d.reason FROM calendar c
CROSS JOIN (VALUES (date '2026-12-25', 'Christmas'), (date '2027-01-01', 'New Year')) d(day, reason)
UNION ALL SELECT id, date '2026-12-12', true, 'Saturday overtime' FROM calendar WHERE code = 'PLANT';
INSERT INTO location_calendar (site_location_id, calendar_id)
SELECT s.id, c.id FROM sites s JOIN calendar c ON c.code = CASE s.number WHEN 'WH01' THEN 'PLANT' ELSE 'TRADE' END;
INSERT INTO vendor_calendar (vendor_id, calendar_id)
SELECT id, (SELECT id FROM calendar WHERE code = 'TRADE') FROM vendor;

INSERT INTO shift_calendar (id, code, name)
VALUES (uuidv7(), 'DAY', 'Day shift'), (uuidv7(), 'LATE', 'Evening shift'),
       (uuidv7(), 'BRAKE', 'Press day shift');
INSERT INTO shift_calendar_window (id, shift_calendar_id, weekday, start_time, end_time)
SELECT uuidv7(), id, n,
       CASE code WHEN 'LATE' THEN time '14:00' ELSE time '06:00' END,
       CASE code WHEN 'LATE' THEN time '22:00' ELSE time '14:00' END
FROM shift_calendar CROSS JOIN generate_series(0, 4) n;
INSERT INTO shift_calendar_exception (id, shift_calendar_id, start_at, end_at, available, reason)
SELECT uuidv7(), c.id, d.day, d.day + interval '1 day', false, d.reason FROM shift_calendar c
CROSS JOIN (VALUES (date '2026-12-25', 'Christmas'), (date '2027-01-01', 'New Year')) d(day, reason);
INSERT INTO shift_calendar_exception (id, shift_calendar_id, start_at, end_at, available, reason)
SELECT uuidv7(), id, '2026-12-12 06:00', '2026-12-12 14:00', true, 'Saturday overtime'
FROM shift_calendar WHERE code IN ('DAY', 'BRAKE');

INSERT INTO work_center (site_location_id, number, name, type_id, status_id)
SELECT (SELECT id FROM sites WHERE number = 'WH01'), code, name,
       (SELECT id FROM work_center_type WHERE code = 'standard'),
       (SELECT id FROM work_center_status WHERE code = 'active')
FROM (VALUES ('CUT','Strip cutting'), ('PRESS','Press brake'), ('FIN','Edge finishing'),
             ('ASM','Assembly'), ('PACK','Packing'), ('MOULD','Injection moulding'),
             ('QA','Batch inspection')) w(code, name);

-- The brake has its own day calendar for maintenance.
INSERT INTO shift_calendar_exception (id, shift_calendar_id, start_at, end_at, available, reason)
SELECT uuidv7(), id, '2026-12-10 06:00', '2026-12-10 11:00', false, 'Brake inspection and die alignment'
FROM shift_calendar WHERE code = 'BRAKE';

INSERT INTO work_center_shift_calendar (work_center_id, shift_calendar_id)
SELECT w.id, c.id FROM work_center w JOIN shift_calendar c ON
    CASE WHEN w.number = 'PRESS' THEN c.code = 'BRAKE'
         WHEN w.number IN ('MOULD','CUT') THEN c.code = 'DAY'
         ELSE c.code IN ('DAY','LATE') END;
INSERT INTO equipment (number, name, site_location_id, work_center_id)
SELECT w.number || '-' || n, w.name || ' ' || n, w.site_location_id, w.id
FROM work_center w CROSS JOIN generate_series(1, 2) n WHERE w.number NOT IN ('PRESS','MOULD','CUT') OR n = 1;
INSERT INTO sched_resource (id, site_location_id, resource_type, equipment_id, code, name, shift_calendar_id)
SELECT uuidv7(), e.site_location_id, 'equipment', e.id, e.number, e.name, c.id
FROM equipment e JOIN shift_calendar c ON c.code =
    CASE WHEN e.number = 'PRESS-1' THEN 'BRAKE' WHEN e.number LIKE '%-1' THEN 'DAY' ELSE 'LATE' END;
INSERT INTO sched_resource_group (id, site_location_id, work_center_id, code, name)
SELECT uuidv7(), site_location_id, id, number, name FROM work_center;
INSERT INTO sched_resource_group_member (group_id, resource_id)
SELECT g.id, r.id FROM sched_resource r JOIN equipment e ON e.id = r.equipment_id
JOIN sched_resource_group g ON g.work_center_id = e.work_center_id;
INSERT INTO sched_site_policy (site_location_id, receiving_cutoff_time)
SELECT id, '07:00' FROM sites;

INSERT INTO bom (number, name, type_id, status_id)
SELECT 'BOM-' || number, name, (SELECT id FROM bom_type WHERE code = 'standard'),
       (SELECT id FROM bom_status WHERE code = 'active') FROM item WHERE number IN ('BRK-200', 'BRK-220', 'BRK-240', 'BRK-260', 'PAD-500');
INSERT INTO bom_item (bom_id, item_id)
SELECT b.id, i.id FROM bom b JOIN item i ON b.number = 'BOM-' || i.number;
INSERT INTO bom_site (bom_id, site_location_id)
SELECT id, (SELECT id FROM sites WHERE number = 'WH01') FROM bom;
INSERT INTO bom_revision (bom_id, site_location_id, revision, number, status_id)
SELECT b.id, s.site_location_id, 'A', b.number || '-A', (SELECT id FROM bom_revision_status WHERE code = 'active')
FROM bom b JOIN bom_site s ON s.bom_id = b.id;

-- Setup in seconds and rate in pieces per hour.
INSERT INTO bom_operation (bom_revision_id, line_number, number, work_center_id, setup_time, run_rate, type_id, status_id)
SELECT r.id, o.seq, r.number || '-' || o.seq, w.id, o.setup, o.rate,
       (SELECT id FROM bom_operation_type WHERE code = 'standard'),
       (SELECT id FROM bom_operation_status WHERE code = 'active')
FROM (VALUES
    ('BRK-200',10,'CUT',900,160), ('BRK-200',20,'PRESS',1500,29),
    ('BRK-200',30,'FIN',600,120), ('BRK-200',40,'QA',300,NULL),
    ('BRK-220',10,'CUT',900,140), ('BRK-220',20,'PRESS',1800,25),
    ('BRK-220',30,'FIN',600,105), ('BRK-220',40,'QA',300,NULL),
    ('BRK-240',10,'ASM',900,58), ('BRK-240',20,'QA',300,NULL), ('BRK-240',30,'PACK',300,150),
    ('BRK-260',10,'ASM',900,48), ('BRK-260',20,'QA',300,NULL), ('BRK-260',30,'PACK',300,140),
    ('PAD-500',10,'MOULD',1800,140), ('PAD-500',20,'QA',300,NULL), ('PAD-500',30,'PACK',300,300)
) o(part, seq, center, setup, rate)
JOIN bom_revision r ON r.number = 'BOM-' || o.part || '-A' JOIN work_center w ON w.number = o.center;

-- Strip and resin quantities are in kg. The nylon pad is clamped between the bracket and frame.
INSERT INTO bom_operation_line (bom_operation_id, line_number, number, item_id, quantity_per_unit, uom_id,
                                type_id, status_id, requirement_id)
SELECT o.id, m.seq, o.number || '-' || m.seq, i.id, m.qty, i.stock_uom_id,
       (SELECT id FROM bom_operation_line_type WHERE code = 'input'),
       (SELECT id FROM bom_operation_line_status WHERE code = 'active'),
       (SELECT id FROM operation_requirement WHERE code = 'material')
FROM (VALUES
    ('BRK-200',1,'STL-400',0.180), ('BRK-220',1,'STL-400',0.240),
    ('BRK-240',1,'BRK-200',1), ('BRK-240',2,'FST-100',2),
    ('BRK-240',3,'FST-120',2), ('BRK-240',4,'RSN-340',0.004),
    ('BRK-260',1,'BRK-200',1), ('BRK-260',2,'FST-100',2),
    ('BRK-260',3,'FST-120',2), ('BRK-260',4,'PAD-500',1),
    ('PAD-500',1,'RSN-300',0.018)
) m(product, seq, part, qty)
JOIN bom_revision r ON r.number = 'BOM-' || m.product || '-A'
JOIN bom_operation o ON o.bom_revision_id = r.id AND o.line_number = 10
JOIN item i ON i.number = m.part;

-- A sample inspection takes 20 minutes per lot. Allow an hour for epoxy to set.
INSERT INTO sched_bom_operation_policy (bom_operation_id, fixed_run_s, move_s, wait_s)
SELECT o.id, CASE WHEN w.number = 'QA' THEN 1200 END, 600,
       CASE WHEN o.number = 'BOM-BRK-240-A-10' THEN 3600
            WHEN w.number = 'MOULD' THEN 1800 ELSE 0 END
FROM bom_operation o JOIN work_center w ON w.id = o.work_center_id;
INSERT INTO sched_bom_operation_resource_req (id, bom_operation_id, line_number, group_id, is_primary)
SELECT uuidv7(), o.id, 1, g.id, true FROM bom_operation o
JOIN sched_resource_group g ON g.work_center_id = o.work_center_id;

-- South sells its remaining brackets without replenishment.
INSERT INTO item_planning_policy (item_id, site_location_id, planning_method, lot_sizing_rule,
    fixed_order_qty, period_order_days, safety_stock_qty, reorder_point_qty, max_stock_qty)
SELECT i.id, s.id, p.method, p.rule, p.fixed_qty, p.days, p.reserve, p.point_qty, p.max_qty
FROM (VALUES
    ('WH01','BRK-200','mrp','poq',NULL,3,0,NULL,NULL),
    ('WH01','BRK-220','mrp','l4l',NULL,NULL,0,NULL,NULL),
    ('WH01','BRK-240','mrp','l4l',NULL,NULL,0,NULL,NULL),
    ('WH01','BRK-260','mrp','l4l',NULL,NULL,0,NULL,NULL),
    ('WH01','PAD-500','mrp','poq',NULL,4,0,NULL,NULL),
    ('WH01','FST-100','mrp','foq',1000,NULL,100,NULL,NULL),
    ('WH01','FST-120','mrp','poq',NULL,5,0,NULL,NULL),
    ('WH01','RSN-340','mrp','l4l',NULL,NULL,0,NULL,NULL),
    ('WH01','RSN-300','rop','min_max',NULL,NULL,20,150,250),
    ('WH01','STL-400','mrp','poq',NULL,7,0,NULL,NULL),
    ('WH02','BRK-240','none','l4l',NULL,NULL,0,NULL,NULL),
    ('WH02','BRK-200','none','l4l',NULL,NULL,0,NULL,NULL),
    ('WH02','FST-100','none','l4l',NULL,NULL,0,NULL,NULL),
    ('WH02','FST-120','mrp','foq',2000,NULL,0,NULL,NULL),
    ('WH02','RSN-340','mrp','l4l',NULL,NULL,0,NULL,NULL)
) p(site, part, method, rule, fixed_qty, days, reserve, point_qty, max_qty)
JOIN sites s ON s.number = p.site JOIN item i ON i.number = p.part;

-- Routes with a fixed batch inspection use the source lead time in working days.
INSERT INTO item_source (id, item_id, site_location_id, source_type, bom_id, bom_revision_id,
                         lead_time_days, min_order_qty, order_multiple)
SELECT uuidv7(), i.id, r.site_location_id, 'make', r.bom_id, r.id, m.days, m.minimum, m.multiple
FROM (VALUES ('BRK-200',4,150,25), ('BRK-220',3,100,10), ('BRK-240',2,120,10),
             ('BRK-260',2,100,10), ('PAD-500',2,200,50)) m(part, days, minimum, multiple)
JOIN item i ON i.number = m.part JOIN bom_item b ON b.item_id = i.id
JOIN bom_revision r ON r.bom_id = b.bom_id;
INSERT INTO item_source (id, item_id, site_location_id, source_type, src_site_location_id,
                         lead_time_days, min_order_qty, order_multiple)
SELECT uuidv7(), id, (SELECT id FROM sites WHERE number = 'WH01'), 'transfer',
       (SELECT id FROM sites WHERE number = 'WH02'), 1, 200, 100
FROM item WHERE number = 'FST-120';
INSERT INTO item_source (id, item_id, site_location_id, source_type, vendor_id, priority,
                         lead_time_days, order_multiple, expiration_at)
SELECT uuidv7(), i.id, s.id, 'buy', v.id, a.priority, a.days, a.pack, a.expires
FROM (VALUES
    ('WH01','FST-100','V01',1,4,100,NULL::timestamptz),
    ('WH01','FST-120','V04',2,6,100,NULL),
    ('WH01','RSN-340','V03',1,6,5,NULL),
    ('WH01','RSN-300','V05',1,5,25,NULL),
    ('WH01','STL-400','V02',1,5,25,'2026-12-31 23:59'),
    ('WH01','STL-400','V04',2,7,25,NULL),
    ('WH02','FST-120','V01',1,5,100,NULL),
    ('WH02','RSN-340','V03',1,6,5,NULL)
) a(site, part, supplier, priority, days, pack, expires)
JOIN vendor v ON v.number = a.supplier JOIN sites s ON s.number = a.site JOIN item i ON i.number = a.part;

-- Split shipments apply to the first line only.
CREATE TEMP TABLE sales AS
SELECT * FROM (VALUES
    (1001,'C01','WH01',date '2026-11-16',date '2026-12-04',date '2026-12-10'),
    (1002,'C02','WH01','2026-11-17','2026-12-09',NULL),
    (1003,'C03','WH01','2026-11-18','2026-12-10',NULL),
    (1004,'C04','WH02','2026-11-19','2026-12-11',NULL),
    (1005,'C05','WH01','2026-11-20','2026-12-11',NULL),
    (1006,'C06','WH01','2026-11-23','2026-12-14',NULL),
    (1007,'C07','WH01','2026-11-23','2026-12-15',NULL),
    (1008,'C08','WH01','2026-11-24','2026-12-16',NULL),
    (1009,'C04','WH01','2026-11-24','2026-12-17',NULL),
    (1010,'C02','WH01','2026-11-25','2026-12-18','2026-12-23'),
    (1011,'C01','WH02','2026-11-25','2026-12-21',NULL),
    (1012,'C06','WH01','2026-11-30','2026-12-21',NULL),
    (1013,'C05','WH01','2026-11-30','2026-12-22',NULL),
    (1014,'C03','WH01','2026-12-01','2026-12-24',NULL),
    (1015,'C08','WH01','2026-12-01','2026-12-28',NULL),
    (1016,'C07','WH01','2026-12-02','2026-12-29',NULL),
    (1017,'C02','WH01','2026-12-02','2026-12-30',NULL),
    (1018,'C01','WH01','2026-12-02','2026-12-31',NULL),
    (1019,'C05','WH01','2026-12-03','2027-01-04','2027-01-11'),
    (1020,'C03','WH01','2026-12-03','2027-01-06',NULL),
    (1021,'C06','WH01','2026-12-03','2027-01-08',NULL),
    (1022,'C04','WH01','2026-12-04','2027-01-13',NULL),
    (1023,'C08','WH01','2026-12-04','2027-01-15',NULL),
    (1024,'C07','WH01','2026-12-04','2027-01-19',NULL),
    (1025,'C01','WH01','2026-12-07','2027-01-22',NULL)
) d(doc, buyer, site, issued, due, second_due);

INSERT INTO sales_order (number, subsidiary_id, customer_id, site_location_id, type_id, status_id, issued_at)
SELECT 'SO-' || d.doc, (SELECT id FROM subsidiary), c.id, s.id,
       (SELECT id FROM sales_order_type WHERE code = 'standard'),
       (SELECT id FROM sales_order_status WHERE code = 'open'), d.issued + time '09:00'
FROM sales d JOIN customer c ON c.number = d.buyer JOIN sites s ON s.number = d.site;

INSERT INTO sales_order_line (sales_order_id, line_number, number, item_id, ordered_quantity,
                              fulfilled_quantity, uom_id, status_id, requested_at, promised_at)
SELECT h.id, m.seq, h.number || '-' || m.seq, i.id, m.qty, m.shipped, i.stock_uom_id,
       (SELECT id FROM sales_order_line_status WHERE code = 'open'), d.due + time '15:00', d.due + time '15:00'
FROM (VALUES
    (1001,1,'BRK-240',600,120), (1001,2,'BRK-200',240,60),
    (1002,1,'BRK-240',384,120), (1002,2,'FST-100',240,100),
    (1003,1,'BRK-220',160,0), (1003,2,'BRK-200',90,0),
    (1004,1,'BRK-240',440,40), (1004,2,'BRK-200',80,0),
    (1005,1,'BRK-240',400,0),
    (1006,1,'BRK-260',150,0), (1006,2,'PAD-500',50,0), (1006,3,'FST-100',100,0),
    (1007,1,'PAD-500',360,0), (1007,2,'RSN-300',50,0),
    (1008,1,'BRK-240',240,0), (1008,2,'BRK-200',140,0),
    (1009,1,'BRK-220',210,0),
    (1010,1,'BRK-260',360,0), (1010,2,'FST-100',200,0),
    (1011,1,'BRK-240',360,0), (1011,2,'BRK-200',60,0),
    (1012,1,'BRK-200',220,0), (1012,2,'BRK-220',150,0),
    (1013,1,'BRK-240',360,0),
    (1014,1,'BRK-260',240,0), (1014,2,'PAD-500',80,0),
    (1015,1,'BRK-240',280,0), (1015,2,'BRK-200',140,0),
    (1016,1,'PAD-500',480,0), (1016,2,'BRK-220',160,0),
    (1017,1,'BRK-260',300,0),
    (1018,1,'BRK-240',310,0), (1018,2,'FST-100',250,0),
    (1019,1,'BRK-220',440,0), (1019,2,'BRK-200',180,0),
    (1020,1,'BRK-260',220,0), (1020,2,'PAD-500',120,0),
    (1021,1,'BRK-240',250,0), (1021,2,'BRK-200',200,0), (1021,3,'FST-100',150,0),
    (1022,1,'BRK-220',260,0),
    (1023,1,'BRK-260',160,0),
    (1024,1,'PAD-500',550,0), (1024,2,'BRK-220',130,0),
    (1025,1,'BRK-240',420,0), (1025,2,'BRK-260',240,0)
) m(doc, seq, part, qty, shipped)
JOIN sales d ON d.doc = m.doc JOIN sales_order h ON h.number = 'SO-' || d.doc
JOIN item i ON i.number = m.part;

INSERT INTO sales_order_line_release (sales_order_line_id, release_number, number, type_id,
                                      status_id, scheduled_at, quantity, issued_at)
SELECT l.id, r.seq, l.number || '-' || r.seq,
       (SELECT id FROM sales_order_line_release_type WHERE code = 'standard'),
       (SELECT id FROM sales_order_line_release_status WHERE code = 'open'),
       r.due + time '15:00', l.ordered_quantity / 2, h.issued_at
FROM sales d JOIN sales_order h ON h.number = 'SO-' || d.doc
JOIN sales_order_line l ON l.sales_order_id = h.id AND l.line_number = 1
CROSS JOIN LATERAL (VALUES (1,d.due), (2,d.second_due)) r(seq, due) WHERE d.second_due IS NOT NULL;

INSERT INTO demand_forecast (id, item_id, site_location_id, demand_pool_id, bucket_date, quantity, uom_id, scenario)
SELECT uuidv7(), i.id, (SELECT id FROM sites WHERE number = 'WH01'), default_demand_pool_id(),
       d.day, d.qty, i.stock_uom_id, 'baseline'
FROM (VALUES
    (date '2026-12-18','BRK-240',480), ('2026-12-23','BRK-260',360),
    ('2027-01-08','BRK-220',600), ('2027-01-15','PAD-500',500),
    ('2027-01-26','BRK-200',250), ('2027-01-29','BRK-220',200),
    ('2027-02-02','BRK-240',320), ('2027-02-05','BRK-260',200),
    ('2027-02-12','PAD-500',400)
) d(day, part, qty) JOIN item i ON i.number = d.part;

CREATE TEMP TABLE purchases AS
SELECT * FROM (VALUES
    (47413,'WH01','V03','RSN-340', 25,  0,date '2026-11-23',date '2026-12-08',date '2026-12-15'),
    (47414,'WH01','V02','STL-400',200,  0,'2026-11-24','2026-12-08','2026-12-08'),
    (47415,'WH01','V04','FST-120',400,  0,'2026-11-25','2026-12-08','2026-12-08'),
    (47416,'WH02','V01','FST-120',2000, 0,'2026-11-30','2026-12-09','2026-12-09'),
    (47417,'WH01','V01','FST-100',2000,500,'2026-11-30','2026-12-10','2026-12-10'),
    (47418,'WH01','V02','STL-400',150,  0,'2026-12-01','2026-12-11','2026-12-11'),
    (47419,'WH01','V01','FST-100',1000, 0,'2026-12-02','2026-12-11','2026-12-11'),
    (47420,'WH02','V01','FST-120',1400,400,'2026-12-02','2026-12-14','2026-12-14'),
    (47421,'WH01','V02','STL-400',100,  0,'2026-12-03','2026-12-14','2026-12-14'),
    (47422,'WH02','V03','RSN-340', 50,  0,'2026-12-04','2026-12-21','2026-12-21')
) d(doc, site, supplier, part, qty, received, issued, requested, promised);

INSERT INTO purchase_order (number, subsidiary_id, vendor_id, site_location_id, type_id, status_id, issued_at)
SELECT 'PO-' || d.doc, (SELECT id FROM subsidiary), v.id, s.id,
       (SELECT id FROM purchase_order_type WHERE code = 'standard'),
       (SELECT id FROM purchase_order_status WHERE code = 'open'), d.issued + time '08:00'
FROM purchases d JOIN vendor v ON v.number = d.supplier JOIN sites s ON s.number = d.site;
INSERT INTO purchase_order_line (purchase_order_id, line_number, number, item_id, ordered_quantity,
                                 received_quantity, uom_id, status_id, requested_at, promised_at)
SELECT h.id, 1, h.number || '-1', i.id, d.qty, d.received, i.stock_uom_id,
       (SELECT id FROM purchase_order_line_status WHERE code = 'open'),
       d.requested + time '07:00', d.promised + time '07:00'
FROM purchases d JOIN purchase_order h ON h.number = 'PO-' || d.doc JOIN item i ON i.number = d.part;
INSERT INTO purchase_order_line_release (purchase_order_line_id, release_number, number, type_id,
                                         status_id, scheduled_at, quantity, issued_at)
SELECT l.id, n, l.number || '-' || n, (SELECT id FROM purchase_order_line_release_type WHERE code = 'standard'),
       (SELECT id FROM purchase_order_line_release_status WHERE code = 'open'),
       l.promised_at + (n - 1) * interval '7 days', l.ordered_quantity / 2, h.issued_at
FROM purchase_order h JOIN purchase_order_line l ON l.purchase_order_id = h.id
CROSS JOIN generate_series(1, 2) n WHERE h.number = 'PO-47416';

-- Partial receipts are included in opening stock.
INSERT INTO receipt (number, purchase_order_id, site_location_id, type_id, status_id, receipt_at)
SELECT 'RC-' || d.doc, p.id, p.site_location_id, (SELECT id FROM receipt_type WHERE code = 'purchase'),
       (SELECT id FROM receipt_status WHERE code = 'posted'),
       CASE d.doc WHEN 47417 THEN timestamp '2026-12-03 10:00' ELSE timestamp '2026-12-04 10:00' END
FROM purchases d JOIN purchase_order p ON p.number = 'PO-' || d.doc WHERE d.received > 0;
INSERT INTO receipt_line (receipt_id, line_number, number, status_id, purchase_order_line_id,
                          received_quantity, uom_id, location_id)
SELECT r.id, 1, r.number || '-1', (SELECT id FROM receipt_line_status WHERE code = 'posted'),
       l.id, l.received_quantity, l.uom_id, b.id
FROM purchases d JOIN receipt r ON r.number = 'RC-' || d.doc
JOIN purchase_order_line l ON l.purchase_order_id = r.purchase_order_id
JOIN racks b ON b.site_id = r.site_location_id AND b.number = 'A01';

CREATE TEMP TABLE transfers AS
SELECT * FROM (VALUES (4001,'FST-120',700,date '2026-12-07','2026-12-08'::date,700),
                    (4002,'RSN-340',2,'2026-12-08','2026-12-09',0),
                    (4003,'FST-120',400,'2026-12-09','2026-12-10',0)) d(doc, part, qty, sent, due, dispatched);
INSERT INTO transfer_order (number, src_site_location_id, dst_site_location_id, type_id, status_id,
                            issued_at, dispatch_at, delivery_at)
SELECT 'TO-' || doc, (SELECT id FROM sites WHERE number = 'WH02'), (SELECT id FROM sites WHERE number = 'WH01'),
       (SELECT id FROM transfer_order_type WHERE code = 'standard'),
       (SELECT id FROM transfer_order_status WHERE code = 'open'),
       '2026-12-04 11:00', sent + time '13:00', due + time '07:00' FROM transfers;
INSERT INTO transfer_order_line (transfer_order_id, line_number, number, status_id, item_id, quantity, fulfilled_quantity, uom_id)
SELECT h.id, 1, h.number || '-1', (SELECT id FROM transfer_order_line_status WHERE code = 'open'),
       i.id, d.qty, d.dispatched, i.stock_uom_id
FROM transfers d JOIN transfer_order h ON h.number = 'TO-' || d.doc JOIN item i ON i.number = d.part;

INSERT INTO work_order (number, subsidiary_id, type_id, status_id, site_location_id, item_id, bom_id,
                        bom_revision_id, quantity, built_quantity, uom_id, planned_start_at,
                        planned_end_at, required_completion_at, issued_at)
SELECT 'WO-' || d.doc, (SELECT id FROM subsidiary), (SELECT id FROM work_order_type WHERE code = 'standard'),
       (SELECT id FROM work_order_status WHERE code = 'open'), r.site_location_id, i.id, b.bom_id, r.id,
       d.qty, d.built, i.stock_uom_id, d.start_day + time '06:00', d.due + time '13:00',
       CASE WHEN d.doc = 8239 THEN timestamp '2026-12-09 08:00' ELSE d.due + time '14:00' END,
       date '2026-12-01' + (d.doc - 8237) / 2 + time '09:00'
FROM (VALUES
    (8237,'BRK-240',280,80,date '2026-12-07',date '2026-12-09'),
    (8238,'BRK-240',300, 0,'2026-12-08','2026-12-10'),
    (8239,'BRK-200',320,60,'2026-12-07','2026-12-10'),
    (8240,'BRK-240',240, 0,'2026-12-09','2026-12-11'),
    (8241,'BRK-200',320, 0,'2026-12-08','2026-12-11'),
    (8242,'BRK-200',300, 0,'2026-12-09','2026-12-11'),
    (8243,'BRK-220',210, 0,'2026-12-14','2026-12-17'),
    (8244,'BRK-200',200, 0,'2026-12-14','2026-12-16')
) d(doc, part, qty, built, start_day, due)
JOIN item i ON i.number = d.part JOIN bom_item b ON b.item_id = i.id JOIN bom_revision r ON r.bom_id = b.bom_id;

-- The last job has no finishing rate on its shop copy.
INSERT INTO work_order_operation (work_order_id, line_number, number, type_id, status_id, work_center_id,
                                  quantity, uom_id, setup_time, run_rate, planned_start_at, planned_end_at, bom_operation_id)
SELECT h.id, o.line_number, h.number || '-' || o.line_number,
       (SELECT id FROM work_order_operation_type WHERE code = 'standard'),
       (SELECT id FROM work_order_operation_status WHERE code = 'open'), o.work_center_id,
       h.quantity, h.uom_id, o.setup_time,
       CASE WHEN h.number = 'WO-8244' AND o.line_number = 30 THEN NULL ELSE o.run_rate END,
       CASE WHEN o.line_number = 10 THEN h.planned_start_at
            WHEN w.number = 'PRESS' THEN h.planned_start_at + interval '3 hours'
            WHEN w.number IN ('FIN','PACK') THEN h.planned_end_at - interval '4 hours'
            WHEN o.line_number = 40 THEN h.planned_end_at - interval '30 minutes'
            ELSE h.planned_end_at - interval '5 hours' END,
       CASE w.number
            WHEN 'CUT' THEN h.planned_start_at + interval '3 hours'
            WHEN 'ASM' THEN h.planned_start_at + interval '7 hours'
            WHEN 'PRESS' THEN h.planned_end_at - interval '4 hours'
            WHEN 'FIN' THEN h.planned_end_at - interval '30 minutes'
            WHEN 'QA' THEN CASE WHEN o.line_number = 40 THEN h.planned_end_at
                                ELSE h.planned_end_at - interval '4 hours 30 minutes' END
            ELSE h.planned_end_at END, o.id
FROM work_order h JOIN bom_operation o ON o.bom_revision_id = h.bom_revision_id
JOIN work_center w ON w.id = o.work_center_id;

-- This lot requires a profile gauge that is out for calibration.
INSERT INTO sched_resource_group (id, site_location_id, code, name)
SELECT uuidv7(), id, 'PROFILE', 'Profile gauges' FROM sites WHERE number = 'WH01';
INSERT INTO equipment (number, name, site_location_id, work_center_id)
SELECT 'GAUGE-1', 'Corner profile gauge', site_location_id, id FROM work_center WHERE number = 'QA';
INSERT INTO sched_resource (id, site_location_id, resource_type, equipment_id, code, name, shift_calendar_id, active)
SELECT uuidv7(), e.site_location_id, 'equipment', e.id, e.number, e.name, c.id, false
FROM equipment e CROSS JOIN shift_calendar c WHERE e.number = 'GAUGE-1' AND c.code = 'DAY';
INSERT INTO sched_resource_group_member (group_id, resource_id)
SELECT g.id, r.id FROM sched_resource_group g CROSS JOIN sched_resource r
WHERE g.code = 'PROFILE' AND r.code = 'GAUGE-1';
INSERT INTO sched_work_order_operation_resource_req
    (id, work_order_operation_id, line_number, group_id, is_primary)
SELECT uuidv7(), o.id, 1, g.id, true
FROM work_order_operation o CROSS JOIN sched_resource_group g
WHERE o.number = 'WO-8243-40' AND g.code = 'PROFILE';

INSERT INTO work_order_operation_line (work_order_operation_id, line_number, number, type_id, status_id,
    requirement_id, item_id, expected_quantity, consumed_quantity, quantity_per_unit, uom_id, bom_operation_line_id)
SELECT o.id, l.line_number, o.number || '-' || l.line_number,
       (SELECT id FROM work_order_operation_line_type WHERE code = 'input'),
       (SELECT id FROM work_order_operation_line_status WHERE code = 'open'),
       l.requirement_id, l.item_id, h.quantity * l.quantity_per_unit,
       h.built_quantity * l.quantity_per_unit, l.quantity_per_unit, l.uom_id, l.id
FROM work_order h JOIN work_order_operation o ON h.id = o.work_order_id
JOIN bom_operation_line l ON l.bom_operation_id = o.bom_operation_id;

INSERT INTO allocation (number, site_location_id, type_id, status_id, reference_number, created_at)
SELECT a.doc, (SELECT id FROM sites WHERE number = 'WH01'),
       (SELECT id FROM allocation_type WHERE code = a.kind),
       (SELECT id FROM allocation_status WHERE code = 'active'), a.job, '2026-12-04 13:00'
FROM (VALUES ('AL-01','WO-8237','order_commit'), ('AL-02','WO-8238','inbound_dedication'),
             ('AL-03','WO-8240','pick_lock')) a(doc, job, kind);

-- One carton is held for inspection. The next epoxy shipment is already reserved.
INSERT INTO allocation_line (allocation_id, line_number, number, status_id, item_id, demand_pool_id,
    supply_inventory_id, supply_purchase_order_line_id, demand_work_order_operation_line_id, quantity, uom_id, created_at)
SELECT a.id, 1, a.number || '-1', (SELECT id FROM allocation_line_status WHERE code = 'active'),
       l.item_id, l.demand_pool_id, d.stock, p.id, l.id, d.qty, l.uom_id, a.created_at
FROM (VALUES ('AL-01',1,'INV-1021',NULL,160), ('AL-02',4,NULL,'PO-47413-1',1.2),
             ('AL-03',2,'INV-TR-B3',NULL,120)) d(doc, seq, stock, po_line, qty)
JOIN allocation a ON a.number = d.doc JOIN work_order_operation_line l ON l.number = a.reference_number || '-10-' || d.seq
LEFT JOIN purchase_order_line p ON p.number = d.po_line;

COMMIT;
