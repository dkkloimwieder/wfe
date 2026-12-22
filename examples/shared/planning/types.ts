export type Decimal = string
export type LocalDate = string
export type Instant = string

export type CatalogData = {
  system_setting: SystemSetting[]
  subsidiary_status: SubsidiaryStatus[]
  location_status: LocationStatus[]
  item_status: ItemStatus[]
  work_center_status: WorkCenterStatus[]
  vendor_status: VendorStatus[]
  customer_status: CustomerStatus[]
  bom_status: BomStatus[]
  bom_revision_status: BomRevisionStatus[]
  bom_operation_status: BomOperationStatus[]
  bom_operation_line_status: BomOperationLineStatus[]
  location_type: LocationType[]
  demand_pool_type: DemandPoolType[]
  demand_pool_status: DemandPoolStatus[]
  allocation_type: AllocationType[]
  allocation_status: AllocationStatus[]
  allocation_line_status: AllocationLineStatus[]
  item_type: ItemType[]
  work_center_type: WorkCenterType[]
  vendor_type: VendorType[]
  customer_type: CustomerType[]
  purchase_order_type: PurchaseOrderType[]
  purchase_order_line_release_type: PurchaseOrderLineReleaseType[]
  sales_order_type: SalesOrderType[]
  sales_order_line_release_type: SalesOrderLineReleaseType[]
  transfer_order_type: TransferOrderType[]
  bom_type: BomType[]
  bom_operation_type: BomOperationType[]
  work_order_type: WorkOrderType[]
  work_order_operation_type: WorkOrderOperationType[]
  purchase_order_status: PurchaseOrderStatus[]
  purchase_order_line_status: PurchaseOrderLineStatus[]
  sales_order_status: SalesOrderStatus[]
  sales_order_line_status: SalesOrderLineStatus[]
  transfer_order_status: TransferOrderStatus[]
  transfer_order_line_status: TransferOrderLineStatus[]
  work_order_status: WorkOrderStatus[]
  purchase_order_line_release_status: PurchaseOrderLineReleaseStatus[]
  sales_order_line_release_status: SalesOrderLineReleaseStatus[]
  work_order_operation_status: WorkOrderOperationStatus[]
  work_order_operation_line_status: WorkOrderOperationLineStatus[]
  receipt_type: ReceiptType[]
  receipt_status: ReceiptStatus[]
  receipt_line_status: ReceiptLineStatus[]
  bom_operation_line_type: BomOperationLineType[]
  work_order_operation_line_type: WorkOrderOperationLineType[]
  lot_status: LotStatus[]
  inventory_type: InventoryType[]
  inventory_status: InventoryStatus[]
  subsidiary: Subsidiary[]
  location: Location[]
  demand_pool: DemandPool[]
  unit_of_measure_type: UnitOfMeasureType[]
  unit_of_measure: UnitOfMeasure[]
  operation_requirement: OperationRequirement[]
  item: Item[]
  work_center: WorkCenter[]
  shift_calendar: ShiftCalendar[]
  shift_calendar_window: ShiftCalendarWindow[]
  shift_calendar_exception: ShiftCalendarException[]
  work_center_shift_calendar: WorkCenterShiftCalendar[]
  vendor: Vendor[]
  customer: Customer[]
  bom: Bom[]
  bom_item: BomItem[]
  bom_site: BomSite[]
  bom_revision: BomRevision[]
  bom_operation: BomOperation[]
  bom_operation_line: BomOperationLine[]
  calendar: Calendar[]
  calendar_exception: CalendarException[]
  location_calendar: LocationCalendar[]
  vendor_calendar: VendorCalendar[]
  item_planning_policy: ItemPlanningPolicy[]
  item_source: ItemSource[]
  employee: Employee[]
}

export type OperationsData = {
  purchase_order: PurchaseOrder[]
  purchase_order_line: PurchaseOrderLine[]
  purchase_order_line_release: PurchaseOrderLineRelease[]
  sales_order: SalesOrder[]
  sales_order_line: SalesOrderLine[]
  sales_order_line_release: SalesOrderLineRelease[]
  transfer_order: TransferOrder[]
  transfer_order_line: TransferOrderLine[]
  receipt: Receipt[]
  receipt_line: ReceiptLine[]
  work_order: WorkOrder[]
  work_order_operation: WorkOrderOperation[]
  work_order_operation_line: WorkOrderOperationLine[]
  lot: Lot[]
  inventory: Inventory[]
  allocation: Allocation[]
  allocation_line: AllocationLine[]
  demand_forecast: DemandForecast[]
  production_execution: ProductionExecution[]
  production_execution_operation: ProductionExecutionOperation[]
}

export type MrpData = {
  mrp_planning_control: MrpPlanningControl[]
  mrp_firm_planned_order: MrpFirmPlannedOrder[]
  mrp_firm_planned_order_line: MrpFirmPlannedOrderLine[]
  mrp_run: MrpRun[]
  mrp_planned_order: MrpPlannedOrder[]
  mrp_supply: MrpSupply[]
  mrp_requirement: MrpRequirement[]
  mrp_pegging: MrpPegging[]
  mrp_action_message: MrpActionMessage[]
}

export type SchedulingData = {
  equipment: Equipment[]
  sched_site_policy: SchedSitePolicy[]
  sched_resource: SchedResource[]
  sched_resource_group: SchedResourceGroup[]
  sched_resource_group_member: SchedResourceGroupMember[]
  sched_capability: SchedCapability[]
  sched_resource_capability: SchedResourceCapability[]
  sched_setup_family: SchedSetupFamily[]
  sched_setup_matrix: SchedSetupMatrix[]
  sched_bom_operation_policy: SchedBomOperationPolicy[]
  sched_bom_operation_resource_req: SchedBomOperationResourceReq[]
  sched_bom_operation_req_capability: SchedBomOperationReqCapability[]
  sched_work_order_operation_policy: SchedWorkOrderOperationPolicy[]
  sched_work_order_operation_resource_req: SchedWorkOrderOperationResourceReq[]
  sched_work_order_operation_req_capability: SchedWorkOrderOperationReqCapability[]
  sched_run: SchedRun[]
  sched_planning_control: SchedPlanningControl[]
  sched_order: SchedOrder[]
  sched_operation_schedule: SchedOperationSchedule[]
  sched_resource_booking: SchedResourceBooking[]
  sched_capacity_load: SchedCapacityLoad[]
  sched_capacity_load_capability: SchedCapacityLoadCapability[]
  sched_exception_message: SchedExceptionMessage[]
}

export type SystemSetting = {
  singleton_key: boolean
  timezone: string
}

export type SubsidiaryStatus = Lookup

type Lookup = {
  id: number
  code: string
  name: string
}

export type LocationStatus = Lookup
export type ItemStatus = Lookup
export type WorkCenterStatus = Lookup
export type VendorStatus = Lookup
export type CustomerStatus = Lookup
export type BomStatus = Lookup
export type BomRevisionStatus = Lookup
export type BomOperationStatus = Lookup
export type BomOperationLineStatus = Lookup

export type LocationType = {
  id: number
  code: string
  name: string
  site: boolean
  stockable: boolean
  nettable: boolean
}

export type DemandPoolType = Lookup
export type DemandPoolStatus = ActiveStatus

type ActiveStatus = {
  id: number
  code: string
  name: string
  active: boolean
}

export type AllocationType = Lookup
export type AllocationStatus = Lookup
export type AllocationLineStatus = ActiveStatus

export type ItemType = {
  id: number
  code: string
  name: string
  inventory: boolean
}

export type WorkCenterType = Lookup
export type VendorType = Lookup
export type CustomerType = Lookup
export type PurchaseOrderType = Lookup
export type PurchaseOrderLineReleaseType = Lookup
export type SalesOrderType = Lookup
export type SalesOrderLineReleaseType = Lookup
export type TransferOrderType = Lookup
export type BomType = Lookup
export type BomOperationType = Lookup
export type WorkOrderType = Lookup
export type WorkOrderOperationType = Lookup
export type PurchaseOrderStatus = OrderStatus

type OrderStatus = {
  id: number
  code: string
  name: string
  open: boolean
}

export type PurchaseOrderLineStatus = OrderStatus
export type SalesOrderStatus = OrderStatus
export type SalesOrderLineStatus = OrderStatus
export type TransferOrderStatus = OrderStatus
export type TransferOrderLineStatus = OrderStatus
export type WorkOrderStatus = OrderStatus
export type PurchaseOrderLineReleaseStatus = ReleaseStatus

type ReleaseStatus = {
  id: number
  code: string
  name: string
  open: boolean
  closed: boolean
}

export type SalesOrderLineReleaseStatus = ReleaseStatus
export type WorkOrderOperationStatus = OrderStatus
export type WorkOrderOperationLineStatus = OrderStatus
export type ReceiptType = Lookup
export type ReceiptStatus = Lookup
export type ReceiptLineStatus = Lookup
export type BomOperationLineType = Lookup
export type WorkOrderOperationLineType = Lookup
export type LotStatus = ActiveStatus

export type InventoryType = {
  id: number
  code: string
  name: string
  composite: boolean
}

export type InventoryStatus = ActiveStatus

export type Subsidiary = {
  id: string
  number: string
  name: string
  legal_name: string | null
  parent_subsidiary_id: string | null
  tax_id: string | null
  transactional: boolean
  elimination: boolean
  status_id: number
  site_owner_id: string | null
}

export type Location = {
  id: string
  subsidiary_id: string
  number: string
  name: string | null
  type_id: number
  site: boolean
  parent_location_id: string | null
  site_location_id: string
  status_id: number
}

export type DemandPool = {
  id: string
  number: string
  name: string
  subsidiary_id: string | null
  type_id: number
  status_id: number
  is_default: boolean
}

export type UnitOfMeasureType = NamedCode

type NamedCode = {
  id: string
  code: string
  name: string
}

export type UnitOfMeasure = {
  id: string
  uom_type_id: string
  code: string
  name: string
  symbol: string | null
  base: boolean
  conversion_rate: Decimal
  active: boolean
}

export type OperationRequirement = NamedCode

export type Item = {
  id: string
  number: string
  name: string
  description: string | null
  reference_number: string | null
  weight: Decimal | null
  weight_uom_id: string | null
  uom_type_id: string
  stock_uom_id: string | null
  purchase_uom_id: string | null
  sales_uom_id: string | null
  consumption_uom_id: string | null
  type_id: number
  status_id: number
  has_stock_uom: boolean
}

export type WorkCenter = {
  id: string
  site_location_id: string
  number: string
  name: string
  type_id: number
  status_id: number
}

export type ShiftCalendar = {
  id: string
  code: string
  name: string
  active: boolean
}

export type ShiftCalendarWindow = {
  id: string
  shift_calendar_id: string
  weekday: number
  start_time: string
  end_time: string | null
  duration_s: number | null
}

export type ShiftCalendarException = {
  id: string
  shift_calendar_id: string
  start_at: Instant
  end_at: Instant
  available: boolean
  reason: string | null
}

export type WorkCenterShiftCalendar = {
  work_center_id: string
  shift_calendar_id: string
}

export type Vendor = {
  id: string
  number: string
  name: string
  legal_name: string | null
  type_id: number
  status_id: number
  account_number: string | null
  tax_id: string | null
}

export type Customer = {
  id: string
  number: string
  name: string
  legal_name: string | null
  type_id: number
  status_id: number
  tax_id: string | null
}

export type PurchaseOrder = {
  id: string
  number: string
  subsidiary_id: string
  type_id: number
  status_id: number
  vendor_id: string
  site_location_id: string
  reference_number: string | null
  issued_at: Instant | null
  closed_at: Instant | null
}

export type PurchaseOrderLine = {
  id: string
  purchase_order_id: string
  line_number: number
  number: string
  status_id: number
  item_id: string
  demand_pool_id: string
  description: string | null
  vendor_item_number: string | null
  ordered_quantity: Decimal | null
  received_quantity: Decimal
  uom_id: string
  unit_price: Decimal | null
  requested_at: Instant | null
  promised_at: Instant | null
  closed_at: Instant | null
}

export type PurchaseOrderLineRelease = {
  id: string
  purchase_order_line_id: string
  release_number: number
  number: string
  reference_number: string | null
  type_id: number
  status_id: number
  scheduled_at: Instant
  window_end_at: Instant | null
  quantity: Decimal
  issued_at: Instant | null
}

export type SalesOrder = {
  id: string
  number: string
  subsidiary_id: string
  type_id: number
  status_id: number
  customer_id: string
  site_location_id: string
  reference_number: string | null
  issued_at: Instant | null
  closed_at: Instant | null
}

export type SalesOrderLine = {
  id: string
  sales_order_id: string
  line_number: number
  number: string
  status_id: number
  item_id: string
  demand_pool_id: string
  description: string | null
  customer_item_number: string | null
  ordered_quantity: Decimal | null
  fulfilled_quantity: Decimal
  uom_id: string
  unit_price: Decimal | null
  requested_at: Instant | null
  promised_at: Instant | null
  closed_at: Instant | null
}

export type SalesOrderLineRelease = {
  id: string
  sales_order_line_id: string
  release_number: number
  number: string
  reference_number: string | null
  type_id: number
  status_id: number
  scheduled_at: Instant
  window_end_at: Instant | null
  quantity: Decimal
  issued_at: Instant | null
}

export type TransferOrder = {
  id: string
  number: string
  src_site_location_id: string
  dst_site_location_id: string
  type_id: number
  status_id: number
  reference_number: string | null
  issued_at: Instant | null
  dispatch_at: Instant | null
  delivery_at: Instant | null
}

export type TransferOrderLine = {
  id: string
  transfer_order_id: string
  line_number: number
  number: string
  status_id: number
  item_id: string
  demand_pool_id: string
  quantity: Decimal
  fulfilled_quantity: Decimal
  received_quantity: Decimal
  uom_id: string
  requires_inventory: boolean
}

export type Receipt = {
  id: string
  number: string
  purchase_order_id: string | null
  transfer_order_id: string | null
  site_location_id: string
  type_id: number
  status_id: number
  reference_number: string | null
  receipt_at: Instant | null
  is_purchase: boolean
}

export type ReceiptLine = {
  id: string
  receipt_id: string
  line_number: number
  number: string
  status_id: number
  purchase_order_line_id: string | null
  transfer_order_line_id: string | null
  purchase_order_line_release_id: string | null
  received_quantity: Decimal
  uom_id: string
  location_id: string
  is_purchase: boolean
}

export type Bom = {
  id: string
  number: string
  name: string | null
  type_id: number
  status_id: number
}

export type BomItem = {
  bom_id: string
  item_id: string
}

export type BomSite = {
  bom_id: string
  site_location_id: string
  active: boolean
}

export type BomRevision = {
  id: string
  bom_id: string
  site_location_id: string
  revision: string
  number: string
  status_id: number
  effective_at: Instant | null
  expiration_at: Instant | null
}

export type BomOperation = {
  id: string
  bom_revision_id: string
  line_number: number
  number: string
  type_id: number
  status_id: number
  optional: boolean
  work_center_id: string
  location_id: string | null
  setup_time: Decimal | null
  run_rate: Decimal | null
}

export type BomOperationLine = {
  id: string
  bom_operation_id: string
  line_number: number
  number: string
  type_id: number
  status_id: number
  requirement_id: string | null
  item_id: string | null
  quantity_per_unit: Decimal | null
  scrap_allowance_rate: Decimal
  uom_id: string | null
  inventory_type_id: number | null
  requirement_role: string | null
}

export type WorkOrder = {
  id: string
  number: string
  subsidiary_id: string
  type_id: number
  status_id: number
  site_location_id: string
  item_id: string
  demand_pool_id: string
  bom_id: string | null
  bom_revision_id: string | null
  quantity: Decimal
  built_quantity: Decimal
  uom_id: string
  reference_number: string | null
  required_completion_at: Instant | null
  planned_start_at: Instant | null
  planned_end_at: Instant | null
  issued_at: Instant | null
}

export type WorkOrderOperation = {
  id: string
  work_order_id: string
  line_number: number
  number: string
  type_id: number
  status_id: number
  optional: boolean
  work_center_id: string
  location_id: string | null
  quantity: Decimal | null
  uom_id: string | null
  setup_time: Decimal | null
  run_rate: Decimal | null
  planned_start_at: Instant | null
  planned_end_at: Instant | null
  bom_operation_id: string | null
}

export type WorkOrderOperationLine = {
  id: string
  work_order_operation_id: string
  line_number: number
  number: string
  type_id: number
  status_id: number
  requirement_id: string | null
  item_id: string | null
  demand_pool_id: string
  expected_quantity: Decimal | null
  consumed_quantity: Decimal
  quantity_per_unit: Decimal | null
  scrap_allowance_rate: Decimal
  uom_id: string | null
  inventory_type_id: number | null
  bom_operation_line_id: string | null
  requirement_role: string | null
}

export type Lot = {
  id: string
  item_id: string
  expiration_at: Instant | null
  status_id: number
}

export type Inventory = {
  id: string
  composite: boolean
  parent_inventory_id: string | null
  item_id: string | null
  lot_id: string | null
  demand_pool_id: string | null
  bom_revision_id: string | null
  work_order_operation_id: string | null
  quantity: Decimal | null
  uom_id: string | null
  location_id: string
  type_id: number
  status_id: number
  requires_inventory: boolean
  requires_composite_parent: boolean
}

export type Allocation = {
  id: string
  number: string
  site_location_id: string
  type_id: number
  status_id: number
  reference_number: string | null
  expires_at: Instant | null
  created_at: Instant
}

export type AllocationLine = {
  id: string
  allocation_id: string
  line_number: number
  number: string
  status_id: number
  item_id: string
  demand_pool_id: string
  origin_receipt_line_id: string | null
  supply_inventory_id: string | null
  supply_purchase_order_line_id: string | null
  supply_purchase_order_line_release_id: string | null
  supply_work_order_id: string | null
  supply_transfer_order_line_id: string | null
  demand_sales_order_line_id: string | null
  demand_sales_order_line_release_id: string | null
  demand_work_order_operation_line_id: string | null
  demand_transfer_order_line_id: string | null
  quantity: Decimal
  consumed_quantity: Decimal
  uom_id: string
  created_at: Instant
  requires_inventory: boolean
}

export type Calendar = {
  id: string
  code: string
  name: string
  workday_mask: number
  timezone: string
  active: boolean
}

export type CalendarException = {
  calendar_id: string
  exception_date: LocalDate
  working_day: boolean
  reason: string | null
}

export type LocationCalendar = {
  site_location_id: string
  calendar_id: string
}

export type VendorCalendar = {
  vendor_id: string
  calendar_id: string
}

export type ItemPlanningPolicy = {
  item_id: string
  site_location_id: string
  planning_method: 'none' | 'mrp' | 'rop'
  phantom: boolean
  pool_isolated: boolean
  requires_engineering_def: boolean
  gr_processing_days: number
  lot_sizing_rule: 'l4l' | 'foq' | 'poq' | 'min_max'
  fixed_order_qty: Decimal | null
  period_order_days: number | null
  safety_stock_qty: Decimal
  safety_stock_policy: 'soft' | 'hard'
  reorder_point_qty: Decimal | null
  max_stock_qty: Decimal | null
  planning_time_fence_days: number
  reschedule_in_dampener_days: number
  reschedule_out_dampener_days: number
  forecast_consume_back_days: number
  forecast_consume_fwd_days: number
}

export type ItemSource = {
  id: string
  item_id: string
  site_location_id: string
  source_type: 'buy' | 'make' | 'transfer'
  priority: number
  vendor_id: string | null
  bom_id: string | null
  bom_revision_id: string | null
  src_site_location_id: string | null
  effective_at: Instant | null
  expiration_at: Instant | null
  lead_time_days: number
  min_order_qty: Decimal
  max_order_qty: Decimal | null
  order_multiple: Decimal | null
  active: boolean
}

export type DemandForecast = {
  id: string
  item_id: string
  site_location_id: string
  demand_pool_id: string
  bucket_date: LocalDate
  quantity: Decimal
  uom_id: string
  scenario: string
}

export type MrpPlanningControl = {
  singleton_key: boolean
  authoritative_run_id: string | null
  next_admission_seq: number
  published_admission_seq: number
  last_firming_seq: number
}

export type MrpFirmPlannedOrder = {
  id: string
  origin_run_id: string
  origin_planned_order_id: string
  item_id: string
  site_location_id: string
  demand_pool_id: string
  item_source_id: string
  order_type: 'purchase' | 'work' | 'transfer'
  intercompany: boolean
  vendor_id: string | null
  src_site_location_id: string | null
  bom_id: string | null
  bom_revision_id: string | null
  quantity: Decimal
  release_date: LocalDate
  receipt_date: LocalDate
  available_date: LocalDate
  status: 'firmed' | 'converted' | 'cancelled'
  converted_purchase_order_id: string | null
  converted_work_order_id: string | null
  converted_transfer_order_id: string | null
}

export type MrpFirmPlannedOrderLine = {
  id: string
  firm_planned_order_id: string
  line_number: number
  line_type: 'component' | 'transfer_dispatch'
  item_id: string
  site_location_id: string
  demand_pool_id: string
  bom_operation_line_id: string | null
  quantity: Decimal
  need_date: LocalDate
}

export type MrpRun = {
  id: string
  subsidiary_id: string | null
  admission_seq: number
  base_firming_seq: number
  status:
    'running' | 'failed' | 'published' | 'completed' | 'superseded' | 'stale'
  engine_version: string
  snapshot_at: Instant
  snapshot_uri: string | null
  display_horizon_days: number
  calc_horizon_date: LocalDate
  forecast_scenario: string
  simulation: boolean
  started_at: Instant
  completed_at: Instant | null
  error_message: string | null
}

export type MrpPlannedOrder = {
  id: string
  mrp_run_id: string
  item_id: string
  site_location_id: string
  demand_pool_id: string
  item_source_id: string
  order_type: 'purchase' | 'work' | 'transfer'
  intercompany: boolean
  vendor_id: string | null
  src_site_location_id: string | null
  bom_id: string | null
  bom_revision_id: string | null
  split_index: number
  quantity: Decimal
  required_release_date: LocalDate
  release_date: LocalDate
  receipt_date: LocalDate
  available_date: LocalDate
  projected_available_date: LocalDate | null
  past_due: boolean
  trigger_type: 'mrp_shortage' | 'safety_stock_refill' | 'rop_trigger'
}

export type MrpSupply = {
  id: string
  mrp_run_id: string
  supply_type:
    | 'inventory'
    | 'purchase_order_line'
    | 'purchase_order_line_release'
    | 'work_order'
    | 'transfer_in_transit'
    | 'transfer_awaiting_dispatch'
    | 'firm_planned_order'
    | 'planned_order'
  inventory_id: string | null
  lot_id: string | null
  purchase_order_line_id: string | null
  purchase_order_line_release_id: string | null
  work_order_id: string | null
  transfer_order_line_id: string | null
  firm_planned_order_id: string | null
  planned_order_id: string | null
  item_id: string | null
  site_location_id: string | null
  demand_pool_id: string | null
}

export type MrpRequirement = {
  id: string
  mrp_run_id: string
  item_id: string
  site_location_id: string
  demand_pool_id: string
  demand_sales_order_line_id: string | null
  demand_sales_order_line_release_id: string | null
  demand_forecast_id: string | null
  demand_work_order_operation_line_id: string | null
  demand_transfer_order_line_id: string | null
  demand_firm_planned_order_line_id: string | null
  demand_planned_order_id: string | null
  bom_operation_line_id: string | null
  enables_supply_id: string | null
  parent_requirement_id: string | null
  need_date: LocalDate
  required_qty: Decimal
  covered_on_time_qty: Decimal
  covered_late_qty: Decimal
  uncovered_qty: Decimal
  projected_coverage_date: LocalDate | null
  at_risk: boolean
}

export type MrpPegging = {
  id: string
  mrp_run_id: string
  requirement_id: string
  pegging_type: 'hard' | 'soft'
  allocation_line_id: string | null
  supply_id: string
  effective_avail_date: LocalDate | null
  supply_uncertain: boolean
  pegged_qty: Decimal
  late: boolean
}

export type MrpActionMessage = {
  id: string
  mrp_run_id: string
  item_id: string
  site_location_id: string
  demand_pool_id: string
  requirement_id: string | null
  supply_id: string | null
  action_type:
    | 'shortage'
    | 'late_component'
    | 'past_due_release'
    | 'engineering_hold'
    | 'blocked_allocation'
    | 'dependency_cycle'
    | 'reschedule_in'
    | 'reschedule_out'
    | 'excess_within_horizon'
    | 'cancel'
    | 'decrease_qty'
    | 'review_displaced_receipt'
    | 'expiring_stock'
  scheduled_date: LocalDate | null
  suggested_date: LocalDate | null
  scheduled_qty: Decimal | null
  suggested_qty: Decimal | null
  reason: string
}

export type Employee = {
  id: string
  number: string
}

export type Equipment = {
  id: string
  number: string
  name: string
  site_location_id: string
  work_center_id: string | null
}

export type ProductionExecution = {
  id: string
  number: string
  site_location_id: string
  started_at: Instant | null
  ended_at: Instant | null
}

export type ProductionExecutionOperation = {
  id: string
  production_execution_id: string
  line_number: number
  number: string
  work_order_operation_id: string
  work_center_id: string
  completed_quantity: Decimal | null
  uom_id: string | null
  started_at: Instant | null
  ended_at: Instant | null
}

export type SchedSitePolicy = {
  site_location_id: string
  receiving_cutoff_time: string
}

export type SchedResource = {
  id: string
  site_location_id: string
  resource_type: 'work_center' | 'equipment' | 'operator' | 'tooling' | 'other'
  work_center_id: string | null
  equipment_id: string | null
  employee_id: string | null
  code: string
  name: string
  shift_calendar_id: string
  efficiency_factor: Decimal
  active: boolean
}

export type SchedResourceGroup = {
  id: string
  site_location_id: string
  work_center_id: string | null
  code: string
  name: string
}

export type SchedResourceGroupMember = {
  site_location_id: string
  group_id: string
  resource_id: string
}

export type SchedCapability = NamedCode

export type SchedResourceCapability = {
  id: string
  resource_id: string
  capability_id: string
  effective_at: Instant | null
  expiration_at: Instant | null
}

export type SchedSetupFamily = NamedCode

export type SchedSetupMatrix = {
  id: string
  resource_id: string | null
  group_id: string | null
  from_type: 'family' | 'no_prior_setup' | 'any'
  from_setup_family_id: string | null
  to_setup_family_id: string
  setup_s: number
}

export type SchedBomOperationPolicy = {
  bom_operation_id: string
  setup_family_id: string | null
  fixed_run_s: number | null
  setup_interruptible: boolean
  run_interruptible: boolean
  queue_s: number
  move_s: number
  wait_s: number
}

export type SchedBomOperationResourceReq = {
  id: string
  bom_operation_id: string
  line_number: number
  resource_id: string | null
  group_id: string | null
  quantity: number
  phase: 'setup_only' | 'run_only' | 'setup_and_run'
  assignment_policy: 'same_resource' | 'any_qualified_per_segment'
  is_primary: boolean
}

export type SchedBomOperationReqCapability = {
  req_id: string
  capability_id: string
}

export type SchedWorkOrderOperationPolicy = {
  work_order_operation_id: string
  setup_family_id: string | null
  fixed_run_s: number | null
  setup_interruptible: boolean
  run_interruptible: boolean
  queue_s: number
  move_s: number
  wait_s: number
}

export type SchedWorkOrderOperationResourceReq = {
  id: string
  work_order_operation_id: string
  line_number: number
  resource_id: string | null
  group_id: string | null
  quantity: number
  phase: 'setup_only' | 'run_only' | 'setup_and_run'
  assignment_policy: 'same_resource' | 'any_qualified_per_segment'
  is_primary: boolean
}

export type SchedWorkOrderOperationReqCapability = {
  req_id: string
  capability_id: string
}

export type SchedRun = {
  id: string
  mrp_run_id: string | null
  admission_seq: number
  simulation: boolean
  status:
    'running' | 'failed' | 'published' | 'completed' | 'superseded' | 'stale'
  engine_version: string
  planning_timezone: string
  capacity_mode: 'infinite' | 'finite'
  direction: 'forward' | 'backward'
  material_mode: 'off' | 'on'
  priority_policy:
    'due_date' | 'priority_due_date' | 'critical_ratio' | 'setup_aware_due_date'
  lookahead_s: number | null
  fail_fast: boolean
  snapshot_at: Instant
  horizon_end_at: Instant
  snapshot_uri: string | null
  started_at: Instant
  completed_at: Instant | null
  error_message: string | null
}

export type SchedPlanningControl = {
  singleton_key: boolean
  authoritative_run_id: string | null
  next_admission_seq: number
  published_admission_seq: number
}

export type SchedOrder = {
  id: string
  sched_run_id: string
  work_order_id: string | null
  firm_planned_order_id: string | null
  planned_order_id: string | null
  durable_key: string
  item_id: string
  site_location_id: string
  qty: Decimal
  priority: number
  due_at: Instant
  earliest_start_at: Instant | null
}

export type SchedOperationSchedule = {
  id: string
  sched_run_id: string
  sched_order_id: string
  line_number: number
  work_order_operation_id: string | null
  bom_operation_id: string | null
  scheduled_start_at: Instant | null
  scheduled_end_at: Instant | null
  setup_s: number
  run_s: number
  late_s: number
  status: 'scheduled' | 'unscheduled'
  status_reason: SchedExceptionMessage['exception_type'] | null
}

export type SchedResourceBooking = {
  id: string
  sched_run_id: string
  operation_schedule_id: string
  req_line_number: number
  resource_id: string | null
  group_id: string | null
  phase: 'setup' | 'run'
  quantity: number
  segment_start_at: Instant
  segment_end_at: Instant
}

export type SchedCapacityLoad = {
  id: string
  sched_run_id: string
  resource_id: string | null
  group_id: string | null
  bucket_start_at: Instant
  bucket_end_at: Instant
  capacity_s: number
  load_s: number
}

export type SchedCapacityLoadCapability = {
  capacity_load_id: string
  capability_id: string
}

export type SchedExceptionMessage = {
  id: string
  sched_run_id: string
  sched_order_id: string | null
  operation_schedule_id: string | null
  resource_id: string | null
  group_id: string | null
  exception_type:
    | 'past_due_start'
    | 'insufficient_lead_time'
    | 'material_delayed'
    | 'material_unavailable'
    | 'expired_lot'
    | 'predecessor_delayed'
    | 'predecessor_unscheduled'
    | 'capacity_constrained'
    | 'no_qualified_resource'
    | 'no_fit_in_horizon'
    | 'capacity_overload'
    | 'late_finish'
    | 'invalid_data'
  reason: string
  occur_at: Instant | null
}
