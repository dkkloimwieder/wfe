-- Assign shop and purchasing numbers to the two converted documents.
BEGIN;
UPDATE work_order SET number = 'WO-8245', issued_at = '2026-12-07 16:15 America/Chicago'
WHERE id IN (SELECT converted_work_order_id FROM mrp_firm_planned_order);
UPDATE work_order_operation o SET number = h.number || '-' || o.line_number
FROM work_order h WHERE h.id = o.work_order_id AND h.number = 'WO-8245';
UPDATE work_order_operation_line l SET number = o.number || '-' || l.line_number
FROM work_order_operation o JOIN work_order h ON h.id = o.work_order_id
WHERE o.id = l.work_order_operation_id AND h.number = 'WO-8245';

UPDATE purchase_order SET number = 'PO-47423', issued_at = '2026-12-07 16:30 America/Chicago'
WHERE id IN (SELECT converted_purchase_order_id FROM mrp_firm_planned_order);
UPDATE purchase_order_line l SET number = p.number || '-' || l.line_number
FROM purchase_order p WHERE p.id = l.purchase_order_id AND p.number = 'PO-47423';
COMMIT;
