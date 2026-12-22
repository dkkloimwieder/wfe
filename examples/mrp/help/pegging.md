## Pegging graph

Pegging links a quantity of supply to a need. Use Graph on a record’s Pegging tab to see the chain of assignments in one run.
Start at Traced record. When Order line appears, choose which line to trace.

| Trace direction | Meaning                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Backward        | Follow demand to its sources and then to the supplies those sources need.                                               |
| Forward         | Follow supply to the demands it covers and onward to their customers.                                                   |
| All             | Combine both paths from the starting record. The trace does not turn around at each stop to collect unrelated branches. |

Use Trace view to switch between Graph and Table for the same direction.

Each box represents one record or supply balance.
A line runs from supply to demand. Its quantity totals the assignments between that pair.
A line can carry both flags.

| Flag | Meaning                                                                          |
| ---- | -------------------------------------------------------------------------------- |
| Late | At least one [assignment](/help/pegging#pegging-table) has a known delay.        |
| Hard | At least one [reservation](/help/supply#allocations) commits supply to the need. |

Select the line for individual [pegging fields](/help/pegging#pegging-table).

## Pegging details

Use Details to inspect a selected box or line without losing your place in the graph.
A box shows its source record. A line shows one set of [assignment fields](/help/pegging#pegging-table) per link.

Record opens the selected document. The box summarizes these values before you select it.

| Field               | Meaning                                                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Item                | [Material number](/help/overview#common-fields)                                                                                                                            |
| Quantity            | Amount on a [proposal](/help/planning#planned-orders), [commitment](/help/planning#firm-orders), [forecast](/help/demand#forecasts) or [stock balance](/help/setup#stock). |
| Available           | [Usable date](/help/planning#dates)                                                                                                                                        |
| Ordered             | Amount on a [sale](/help/demand#sales-orders), [purchase](/help/supply#purchase-orders), [job](/help/supply#work-orders) or [transfer](/help/supply#transfers).            |
| Promised            | [Customer](/help/demand#sales-orders) or [vendor](/help/supply#purchase-orders) commitment.                                                                                |
| Required completion | [Job deadline](/help/supply#work-orders)                                                                                                                                   |
| Delivery            | [Transfer arrival](/help/supply#transfers)                                                                                                                                 |
| Bucket date         | [Forecast day](/help/demand#forecasts)                                                                                                                                     |
| Pegged quantity     | Total assignments from a pooled balance across this run.                                                                                                                   |
| Snapshot            | [Calculation input time](/help/planning#runs)                                                                                                                              |
| Expires             | Lot expiration time. The last usable date precedes the expiration date.                                                                                                    |
| Uncovered           | [Gap in coverage](/help/planning#requirements)                                                                                                                             |

Select a box for the fields of the corresponding record. Inventory also shows the snapshot and any lot expiration.
For a gap, check [Requirements](/requirements) even when no line reaches the box.

| Field          | Meaning                                                         |
| -------------- | --------------------------------------------------------------- |
| Record         | Link to the selected record when available.                     |
| Uncovered      | [Quantity without reliable supply](/help/planning#requirements) |
| Uncovered item | [Material in short supply](/help/overview#common-fields)        |
| Needed on      | [Date of the need](/help/planning#requirements)                 |

## Pegging table

Choose Table to check individual assignments behind a graph line. Each row comes from one link in the selected trace.
Coverage and Demand covered show the same links from opposite ends.

| Field            | Meaning                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| Supply           | Stock, supply line or order that provides the units.                                                       |
| Demand           | [Record that needs material](/help/demand#demand-types)                                                    |
| Item             | [Material number](/help/overview#common-fields)                                                            |
| Needed on        | Date the requirement falls due. Open it to check the full need.                                            |
| Pegged quantity  | Amount this source assigns to this need in base units.                                                     |
| Available        | Usable date after delays. Check Uncertain when the date is blank.                                          |
| Type             | How the assignment arose.                                                                                  |
| Late             | Whether the known usable date falls after Needed on. No alone does not prove timely coverage.              |
| Uncertain        | Whether the engine lacks a reliable date. A blank date with No means stock can serve the need immediately. |
| Allocation line  | [Reservation](/help/supply#allocations) behind a hard assignment.                                          |
| Purchase release | Scheduled portion of a [purchase line](/help/supply#purchase-lines).                                       |

| Type | Meaning                                                                 |
| ---- | ----------------------------------------------------------------------- |
| Hard | An existing [reservation](/help/supply#allocations) assigns the supply. |
| Soft | The calculation assigns free supply to this need.                       |

## Reading the timeline

Use the [Timeline](/timeline) for dates and Pegging for quantities.
A line on the [order timeline](/help/planning#timeline) connects a supplying bar to a consuming order.
Several assignments can share that line. Check the table for individual quantities and reservations.
