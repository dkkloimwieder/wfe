Check [needs](/help/planning#requirements), [proposals](/help/planning#planned-orders) and [messages](/help/planning#action-messages) together to see what needs attention.
Compare the [timeline](/help/planning#timeline), [firm orders](/help/planning#firm-orders) and [runs](/help/planning#runs) to see how the plan changes.

## Planned orders

Use [Planned orders](/) to see what the engine proposes buying, making or moving.
Each row represents one lot from the selected calculation. The item tab shows the published proposals for that item.

| Field                      | Meaning                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------- |
| ID                         | [Short proposal identifier](/help/overview#common-fields)                              |
| Type                       | How the plan obtains the material.                                                     |
| Item                       | [Material number](/help/overview#common-fields)                                        |
| Site                       | [Facility number](/help/overview#common-fields)                                        |
| Quantity                   | [Amount in base units](/help/overview#common-fields)                                   |
| Trigger                    | Reason for replenishment. Check the rules below.                                       |
| Required release           | [Ideal start](/help/planning#dates)                                                    |
| Release                    | [Planned start](/help/planning#dates)                                                  |
| Receipt                    | [Arrival or production finish](/help/planning#dates)                                   |
| Available                  | [Usable date](/help/planning#dates)                                                    |
| Projected available        | [Usable date after input delays](/help/planning#dates)                                 |
| Past due                   | The ideal start precedes the planning date. A time fence alone does not set this flag. |
| Demand pool                | [Group that can use the lot](/help/planning#order-planning)                            |
| Vendor                     | [Supplier](/help/planning#order-planning)                                              |
| Source site                | [Dispatch facility](/help/planning#order-planning)                                     |
| Bill of materials revision | [Production instructions](/help/planning#order-planning)                               |
| Source type                | [Supply method](/help/planning#order-planning)                                         |
| Source priority            | [Source preference](/help/planning#order-planning)                                     |
| Intercompany               | [Transfer across subsidiaries](/help/planning#order-planning)                          |
| Split index                | [Lot position](/help/planning#order-planning)                                          |
| Run                        | [Original calculation](/help/planning#order-planning)                                  |
| Firm order                 | [Later commitment](/help/planning#order-planning)                                      |

| Type     | Meaning             |
| -------- | ------------------- |
| Purchase | Buy from a vendor.  |
| Work     | Make at the site.   |
| Transfer | Move between sites. |

| Trigger               | Meaning                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------- |
| Shortage              | A gap in demand coverage calls for more supply.                                         |
| Safety stock refill   | The plan restores a reserve.                                                            |
| Reorder point trigger | The [stock position](/help/setup#planning-policy) reaches or falls below the threshold. |

## Planned order

Use Planned order to verify one proposal before tracing its effects.
The section draws on the [planned lot](/help/planning#planned-orders) in its original run.

| Field    | Meaning                                                               |
| -------- | --------------------------------------------------------------------- |
| ID       | [Full record identifier](/help/overview#common-fields)                |
| Type     | [Order category](/help/planning#planned-orders)                       |
| Item     | [Material number](/help/planning#planned-orders)                      |
| Site     | [Receiving facility](/help/planning#planned-orders)                   |
| Quantity | [Proposed amount](/help/planning#planned-orders)                      |
| Trigger  | [Reason for replenishment](/help/planning#planned-orders)             |
| Past due | [Ideal start before the snapshot date](/help/planning#planned-orders) |

## Dates

Compare Available with Projected available to spot delays from missing inputs.
These dates come from the proposal. Firm orders keep the original proposal’s Required release and Projected available for comparison.

| Field               | Meaning                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Required release    | Ideal start before the engine applies the earliest permitted release.                                                  |
| Release             | Start the plan can use after calendar and [time fence](/help/setup#planning-policy) limits.                            |
| Receipt             | Planned physical arrival or production finish.                                                                         |
| Available           | Date material becomes usable after receiving time.                                                                     |
| Projected available | Expected usable date after component or dispatch delays. The engine leaves this empty when it cannot establish a date. |

## Order planning

Use Planning on a proposed or firm order to check the source and follow the lot between records.
The order supplies the route details. The source record supplies its type and priority.

| Field                      | Meaning                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| Demand pool                | [Group that can use this supply](/help/overview#common-fields)                                    |
| Vendor                     | Supplier for a purchase.                                                                          |
| Source site                | Dispatch facility for a transfer.                                                                 |
| Bill of materials revision | [Production instructions](/help/setup#bills-of-materials) for a work order.                       |
| Source type                | [Supply method](/help/setup#sources)                                                              |
| Source priority            | [Preference among sources](/help/setup#sources)                                                   |
| Intercompany               | Whether a transfer crosses subsidiary boundaries.                                                 |
| Split index                | Position among lots for one replenishment, starting at one.                                       |
| Run                        | [Calculation](/help/overview#common-fields) behind the proposal or the selected firm order links. |
| Firm order                 | [Commitment](/help/planning#firm-orders) that came from the proposal.                             |
| Origin planned order       | [Proposal](/help/planning#planned-orders) behind a firm order.                                    |

## Timeline

Use the [Timeline](/timeline) to compare releases and arrivals for planned orders and firm supplies in one run.
Expand an item to see a row for each order. Double-click a bar or focus it and press Enter to open the order.

| Label          | Meaning                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Item and order | Item number and name above each order type and short identifier.                                                                           |
| Quantity       | [Order amount](/help/overview#common-fields) on bars with room for the label. Hover to check short bars. The bar includes the receipt day. |
| Receiving      | Extra days after Receipt through Available.                                                                                                |
| Late           | Projected available when it falls after Available on a planned order.                                                                      |

A line connects the supplying order to the consuming order. Hover over or select an order to see its direct connections.
Both orders must appear on the timeline. See [Pegging](/help/pegging#pegging-graph) for links to other records.
Fit time range restores the full span. Use the arrows and zoom controls to inspect shorter periods.

Inspect a proposed lot for these [planned order fields](/help/planning#planned-orders).

| Field               | Meaning                                                               |
| ------------------- | --------------------------------------------------------------------- |
| ID                  | [Short proposal identifier](/help/overview#common-fields)             |
| Type                | [Order category](/help/planning#planned-orders)                       |
| Item                | [Material number](/help/overview#common-fields)                       |
| Site                | [Receiving facility](/help/overview#common-fields)                    |
| Quantity            | [Proposed amount](/help/overview#common-fields)                       |
| Trigger             | [Reason for replenishment](/help/planning#planned-orders)             |
| Required release    | [Ideal start](/help/planning#dates)                                   |
| Release             | [Planned start](/help/planning#dates)                                 |
| Receipt             | [Arrival or production finish](/help/planning#dates)                  |
| Available           | [Usable date](/help/planning#dates)                                   |
| Projected available | [Usable date after input delays](/help/planning#dates)                |
| Past due            | [Ideal start before the planning date](/help/planning#planned-orders) |

Inspect a commitment for these [firm order fields](/help/planning#firm-orders).

| Field           | Meaning                                                     |
| --------------- | ----------------------------------------------------------- |
| ID              | [Short commitment identifier](/help/overview#common-fields) |
| Status          | [State of the commitment](/help/planning#firm-orders)       |
| Type            | [Order category](/help/planning#planned-orders)             |
| Item            | [Material number](/help/overview#common-fields)             |
| Site            | [Receiving facility](/help/overview#common-fields)          |
| Quantity        | [Committed amount](/help/overview#common-fields)            |
| Release         | [Planned start](/help/planning#dates)                       |
| Receipt         | [Arrival or production finish](/help/planning#dates)        |
| Available       | [Usable date](/help/planning#dates)                         |
| Converted order | [Resulting document](/help/planning#firm-orders)            |
| Origin run      | [Original calculation](/help/planning#firm-orders)          |

## Requirements

Use [Requirements](/requirements) to find material that may miss its date.
Each row shows one need and the engine’s final assessment of its supply.
A [phantom assembly](/help/setup#planning-policy) takes its coverage from its components.
The item tab limits the published results to that item.

| Field              | Meaning                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| Item               | [Material number](/help/overview#common-fields)                                                               |
| Site               | [Facility number](/help/overview#common-fields)                                                               |
| Need date          | Day the material must be usable. Open it to see Coverage.                                                     |
| Demand             | [Origin of the need](/help/demand#demand-types)                                                               |
| Required           | Total amount in base units.                                                                                   |
| Covered on time    | Known supply available by the need date.                                                                      |
| Covered late       | Known supply available after the need date.                                                                   |
| Uncovered          | Unassigned units plus units with uncertain supply. Even a reservation can leave a gap.                        |
| Projected coverage | Date of full known coverage. Stock alone uses the snapshot date. Any uncovered amount leaves this date empty. |
| At risk            | Warning for a late or uncovered need or an outstanding engineering hold.                                      |
| Demand pool        | [Group that can use the supply](/help/planning#requirement-planning)                                          |
| Run                | [Planning calculation](/help/planning#requirement-planning)                                                   |
| Bill component     | [Input on the production instructions](/help/planning#requirement-planning)                                   |
| Enables supply     | [Dependent order or receipt](/help/planning#requirement-planning)                                             |
| Sales release      | [Scheduled part of a sale](/help/planning#requirement-planning)                                               |
| Work component     | [Input on a job](/help/planning#requirement-planning)                                                         |
| Frozen line        | [Input on a commitment](/help/planning#requirement-planning)                                                  |

## Requirement

Use Requirement to check one need before opening its assignments.
The section uses one row from [Requirements](/help/planning#requirements).

| Field              | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| ID                 | [Full record identifier](/help/overview#common-fields)         |
| Item               | [Material number](/help/planning#requirements)                 |
| Site               | [Consuming facility](/help/planning#requirements)              |
| Need date          | [Day material must be usable](/help/planning#requirements)     |
| Demand             | [Origin of the need](/help/planning#requirements)              |
| Required           | [Total amount](/help/planning#requirements)                    |
| Covered on time    | [Supply ready by the need date](/help/planning#requirements)   |
| Covered late       | [Supply ready later](/help/planning#requirements)              |
| Uncovered          | [Amount without reliable supply](/help/planning#requirements)  |
| Projected coverage | [Date of full coverage](/help/planning#requirements)           |
| At risk            | [Warning of a gap, delay or hold](/help/planning#requirements) |

## Requirement planning

Use Planning on a requirement to trace one need to its run and source line.
The engine keeps these references when it derives material needs.

| Field          | Meaning                                                                |
| -------------- | ---------------------------------------------------------------------- |
| Demand pool    | [Group that can use this supply](/help/overview#common-fields)         |
| Run            | [Planning calculation](/help/overview#common-fields)                   |
| Bill component | Input line on the [bill of materials](/help/setup#bill-components).    |
| Enables supply | Order or receipt that depends on this input.                           |
| Sales release  | Separately scheduled part of a [sales line](/help/demand#sales-lines). |
| Work component | Input line on an existing [work order](/help/supply#work-components).  |
| Frozen line    | Line position on a [firm order](/help/planning#frozen-lines).          |

## Coverage

Check Coverage when a requirement shows late or uncovered units.
Each row represents one supply assignment from the run. Unassigned units have no row.

| Field            | Meaning                                                       |
| ---------------- | ------------------------------------------------------------- |
| Supply           | [Source of units](/help/pegging#pegging-table)                |
| Pegged quantity  | [Assigned amount](/help/pegging#pegging-table)                |
| Available        | [Usable date after delays](/help/pegging#pegging-table)       |
| Type             | [Basis for assignment](/help/pegging#pegging-table)           |
| Late             | [Known delay past the need date](/help/pegging#pegging-table) |
| Uncertain        | [Unknown availability](/help/pegging#pegging-table)           |
| Allocation line  | [Reservation reference](/help/pegging#pegging-table)          |
| Purchase release | [Scheduled part of a purchase](/help/pegging#pegging-table)   |

See the [pegging fields](/help/pegging#pegging-table) for definitions and missing dates.

## Demand covered

Use Demand covered to see who depends on this order. Each row shows one assignment from this supply in the selected run.
After conversion the app follows the resulting order.

| Field            | Meaning                                                       |
| ---------------- | ------------------------------------------------------------- |
| Demand           | [Consuming record](/help/pegging#pegging-table)               |
| Needed on        | [Requirement date](/help/pegging#pegging-table)               |
| Pegged quantity  | [Assigned amount](/help/pegging#pegging-table)                |
| Type             | [Basis for assignment](/help/pegging#pegging-table)           |
| Late             | [Known delay past the need date](/help/pegging#pegging-table) |
| Allocation line  | [Reservation reference](/help/pegging#pegging-table)          |
| Purchase release | [Scheduled part of a purchase](/help/pegging#pegging-table)   |
| Uncertain        | [Unknown availability](/help/pegging#pegging-table)           |
| Available        | [Usable date after delays](/help/pegging#pegging-table)       |

## Components

Use Components on a proposal to see what must arrive before the order can supply anything.
Each row shows one [requirement](/help/planning#requirements) for this order in the selected plan. A transfer needs stock at dispatch.

| Field              | Meaning                                                                     |
| ------------------ | --------------------------------------------------------------------------- |
| Item               | [Material number](/help/planning#requirements)                              |
| Site               | [Consuming facility](/help/planning#requirements)                           |
| Need date          | [Day material must be usable](/help/planning#requirements)                  |
| Demand             | [Origin of the need](/help/planning#requirements)                           |
| Required           | [Total amount](/help/planning#requirements)                                 |
| Covered on time    | [Supply ready by the need date](/help/planning#requirements)                |
| Covered late       | [Supply ready later](/help/planning#requirements)                           |
| Uncovered          | [Amount without reliable supply](/help/planning#requirements)               |
| Projected coverage | [Date of full coverage](/help/planning#requirements)                        |
| At risk            | [Warning of a gap, delay or hold](/help/planning#requirements)              |
| Demand pool        | [Group that can use the supply](/help/planning#requirement-planning)        |
| Run                | [Planning calculation](/help/planning#requirement-planning)                 |
| Bill component     | [Input on the production instructions](/help/planning#requirement-planning) |
| Enables supply     | [Dependent order or receipt](/help/planning#requirement-planning)           |
| Work component     | [Input on a job](/help/planning#requirement-planning)                       |
| Frozen line        | [Input on a commitment](/help/planning#requirement-planning)                |

## Action messages

Start with [Action messages](/action-messages) to find problems and suggested changes.
Each row shows one finding from the selected run. Read Reason before comparing dates or quantities.

| Field              | Meaning                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Message            | [Condition or suggestion](/help/planning#message-types)                                          |
| Item               | [Material number](/help/overview#common-fields)                                                  |
| Site               | [Facility number](/help/overview#common-fields)                                                  |
| Order or demand    | Supply record when present. Otherwise follow the demand behind the requirement.                  |
| Scheduled date     | Date under review. It can mean the need date, planned receipt, ideal release or last usable day. |
| Suggested date     | Proposed date or revised projection, depending on the message.                                   |
| Scheduled quantity | Amount under review. A shortage reports the gap. A reduction reports the current amount.         |
| Suggested quantity | Proposed remaining amount. Cancel suggests zero.                                                 |
| Reason             | Calculation or obstacle behind the advice.                                                       |
| Run                | [Planning calculation](/help/overview#common-fields)                                             |
| Demand pool        | [Group that can use this supply](/help/overview#common-fields)                                   |
| Requirement        | [Affected need](/help/planning#requirements)                                                     |

## Message types

Use the message to choose what to check next. The engine leaves the underlying orders unchanged.

| Message                  | Meaning and what to check                                                                                                                     |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Shortage                 | A need lacks supply or free stock falls below a hard reserve. Check open quantities and dates.                                                |
| Late component           | An input delays supply or prevents a reliable date. Trace backward to the missing input.                                                      |
| Past due release         | The ideal release precedes the snapshot date. Compare the attainable release with the customer promise.                                       |
| Engineering hold         | An open amount needs an engineering definition. Check the item policy and production instructions.                                            |
| Blocked allocation       | Reserved inventory cannot reliably cover its assignment. Check its status and lot.                                                            |
| Dependency cycle         | Supply depends on itself through other assignments. Trace the loop to find where a separate supply could break it.                            |
| Reschedule in            | An earlier receipt could serve the first assigned need. Check whether the supplier or shop can meet it.                                       |
| Reschedule out           | A later receipt could still meet demand. Check receiving time and other commitments before postponing it.                                     |
| Excess within horizon    | Surplus remains without a specific cancellation or reduction. Check later demand and work already under way.                                  |
| Cancel                   | The plan suggests removing the outstanding receipt. Check commitments beyond the planning window.                                             |
| Decrease quantity        | The plan suggests a smaller outstanding receipt. Check the amount to keep, including any source minimum and multiple.                         |
| Review displaced receipt | An uncertain receipt or a possible alternative to late or uncertain supply needs review. Compare availability before counting either receipt. |
| Expiring stock           | Unused units remain on a lot’s last usable day. Check whether earlier demand could use them.                                                  |

## Messages

Use Messages to focus on one order or requirement.
Each row comes from [Action messages](/help/planning#action-messages).
An order includes messages for its supply, component needs and covered demand. A requirement includes its own messages and those for linked supplies.

| Field              | Meaning                                                          |
| ------------------ | ---------------------------------------------------------------- |
| Message            | [Condition or suggestion](/help/planning#action-messages)        |
| Item               | [Material number](/help/planning#action-messages)                |
| Site               | [Affected facility](/help/planning#action-messages)              |
| Order or demand    | [Supply or consuming record](/help/planning#action-messages)     |
| Scheduled date     | [Date under review](/help/planning#action-messages)              |
| Suggested date     | [Proposed or projected date](/help/planning#action-messages)     |
| Scheduled quantity | [Amount under review](/help/planning#action-messages)            |
| Suggested quantity | [Proposed remaining amount](/help/planning#action-messages)      |
| Reason             | [Explanation of the advice](/help/planning#action-messages)      |
| Run                | [Calculation behind the message](/help/planning#action-messages) |
| Demand pool        | [Group that can use the supply](/help/planning#action-messages)  |
| Requirement        | [Affected need](/help/planning#action-messages)                  |

## Firm orders

Use [Firm orders](/firm-orders) to check which proposals became commitments.
Each row shows one firm order, including orders that now have operational documents.

| Field                      | Meaning                                                       |
| -------------------------- | ------------------------------------------------------------- |
| ID                         | [Short commitment identifier](/help/overview#common-fields)   |
| Status                     | State of the commitment.                                      |
| Type                       | [Order category](/help/planning#planned-orders)               |
| Item                       | [Material number](/help/overview#common-fields)               |
| Site                       | [Facility number](/help/overview#common-fields)               |
| Quantity                   | [Amount in base units](/help/overview#common-fields)          |
| Release                    | [Planned start](/help/planning#dates)                         |
| Receipt                    | [Arrival or production finish](/help/planning#dates)          |
| Available                  | [Usable date](/help/planning#dates)                           |
| Converted order            | Purchase, work or transfer order that took over the supply.   |
| Origin run                 | Calculation that proposed the lot.                            |
| Demand pool                | [Group that can use the lot](/help/planning#order-planning)   |
| Vendor                     | [Supplier](/help/planning#order-planning)                     |
| Source site                | [Dispatch facility](/help/planning#order-planning)            |
| Bill of materials revision | [Production instructions](/help/planning#order-planning)      |
| Source type                | [Supply method](/help/planning#order-planning)                |
| Source priority            | [Source preference](/help/planning#order-planning)            |
| Intercompany               | [Transfer across subsidiaries](/help/planning#order-planning) |
| Origin planned order       | [Original proposal](/help/planning#order-planning)            |
| Required release           | [Ideal start](/help/planning#dates)                           |
| Projected available        | [Usable date after input delays](/help/planning#dates)        |

| Status    | Meaning                                    |
| --------- | ------------------------------------------ |
| Firmed    | The proposal now represents a commitment.  |
| Converted | An operational order took over the supply. |

## Firm order

Check Firm order to distinguish a commitment from its replacement. The section shows one [firm order](/help/planning#firm-orders).

| Field           | Meaning                                                |
| --------------- | ------------------------------------------------------ |
| ID              | [Full record identifier](/help/overview#common-fields) |
| Status          | [State of the commitment](/help/planning#firm-orders)  |
| Type            | [Order category](/help/planning#firm-orders)           |
| Item            | [Material number](/help/planning#firm-orders)          |
| Site            | [Receiving facility](/help/planning#firm-orders)       |
| Quantity        | [Committed amount](/help/planning#firm-orders)         |
| Converted order | [Resulting document](/help/planning#firm-orders)       |
| Origin run      | [Original calculation](/help/planning#firm-orders)     |

## Frozen lines

Use Frozen lines to see which inputs the commitment preserved.
Each row shows one component or dispatch need from the original proposal. Firming keeps the final inputs after expanding intermediate assemblies.

| Field          | Meaning                                                             |
| -------------- | ------------------------------------------------------------------- |
| Line           | Position within the commitment.                                     |
| Type           | Purpose of the preserved input.                                     |
| Item           | [Material number](/help/overview#common-fields)                     |
| Site           | [Facility number](/help/overview#common-fields)                     |
| Quantity       | [Amount in base units](/help/overview#common-fields)                |
| Needed on      | Original need date.                                                 |
| Demand pool    | [Group that can use this supply](/help/overview#common-fields)      |
| Bill component | [Input on the production instructions](/help/setup#bill-components) |

| Type              | Meaning                    |
| ----------------- | -------------------------- |
| Component         | Material for production.   |
| Transfer dispatch | Stock at the sending site. |

## Runs

Open [Runs](/runs) to compare saved plans. Each row records one calculation. Open Snapshot for its result tabs.

| Field                 | Meaning                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| Snapshot              | Input time. Its local date anchors planning.                                                        |
| Status                | Whether this plan is current, earlier or a completed trial.                                         |
| Simulation            | Trial that leaves the published plan in place.                                                      |
| Display horizon       | Requested planning span in days.                                                                    |
| Calculation horizon   | Extended end date. The engine looks farther ahead because later needs can require earlier releases. |
| Forecast scenario     | Set of [forecasts](/help/demand#forecasts) the calculation uses.                                    |
| Started               | Time the calculation began.                                                                         |
| Completed             | Time the calculation finished.                                                                      |
| Admission sequence    | Order in which the engine accepted calculations.                                                    |
| Base firming sequence | Last firming change in the starting inputs.                                                         |
| Engine version        | Version of the planning software.                                                                   |

| Status     | Meaning                                             |
| ---------- | --------------------------------------------------- |
| Published  | Current plan for the main planning pages.           |
| Superseded | Earlier plan that a later calculation replaced.     |
| Completed  | Finished calculation. Check Simulation for a trial. |

## Run

Use Run to confirm the basis of the open result tabs. It shows one [calculation](/help/planning#runs).

| Field                 | Meaning                                                   |
| --------------------- | --------------------------------------------------------- |
| ID                    | [Full record identifier](/help/overview#common-fields)    |
| Snapshot              | [Input time](/help/planning#runs)                         |
| Status                | [Calculation state](/help/planning#runs)                  |
| Simulation            | [Trial indicator](/help/planning#runs)                    |
| Display horizon       | [Requested planning span](/help/planning#runs)            |
| Calculation horizon   | [Extended end date](/help/planning#runs)                  |
| Forecast scenario     | [Forecast set](/help/planning#runs)                       |
| Started               | [Calculation start](/help/planning#runs)                  |
| Completed             | [Calculation finish](/help/planning#runs)                 |
| Admission sequence    | [Acceptance order](/help/planning#runs)                   |
| Base firming sequence | [Starting point for firming changes](/help/planning#runs) |
| Engine version        | [Planning software version](/help/planning#runs)          |
