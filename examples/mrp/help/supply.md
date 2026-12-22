Check [purchases](/help/supply#purchase-orders) for vendor receipts, [work orders](/help/supply#work-orders) for production and [transfers](/help/supply#transfers) for arrivals from another site.
Check [allocations](/help/supply#allocations) before counting a receipt as free supply.

## Purchase orders

Use [Purchase orders](/purchase-orders) to see what a vendor still owes.
Each row combines a purchase line with its document. The plan can split the outstanding amount across scheduled releases.

| Field        | Meaning                                                                            |
| ------------ | ---------------------------------------------------------------------------------- |
| Order number | Document number. Open it for the header and lines.                                 |
| Vendor       | Supplier name.                                                                     |
| Item         | [Material number](/help/overview#common-fields)                                    |
| Site         | [Facility number](/help/overview#common-fields)                                    |
| Ordered      | Amount on this line in its original unit.                                          |
| Received     | Amount that arrived at the destination.                                            |
| Issued       | Time the business issued the order.                                                |
| Closed       | Time the business closed the order.                                                |
| Requested    | Requested receipt time.                                                            |
| Promised     | Vendor commitment. For the line date the engine prefers this time, then Requested. |
| Status       | [Line state](/help/overview#common-fields)                                         |
| Line number  | Business identifier for this line.                                                 |
| Line         | Position within the document.                                                      |
| Unit         | [Unit code](/help/overview#common-fields)                                          |
| Demand pool  | [Group that can use this supply](/help/overview#common-fields)                     |
| Order status | [Document state](/help/overview#common-fields)                                     |
| Type         | Document category.                                                                 |
| Subsidiary   | Business unit on the document.                                                     |
| Line closed  | Time the business closed this line.                                                |

## Purchase order

Use Order to confirm the supplier and state of one [purchase document](/help/supply#purchase-orders). The header applies to all its lines.

| Field        | Meaning                                                                    |
| ------------ | -------------------------------------------------------------------------- |
| ID           | [Full record identifier](/help/overview#common-fields)                     |
| Order number | [Document number](/help/supply#purchase-orders)                            |
| Vendor       | [Supplier](/help/supply#purchase-orders)                                   |
| Site         | [Facility number](/help/supply#purchase-orders)                            |
| Issued       | [Issue time](/help/supply#purchase-orders)                                 |
| Closed       | [Closing time](/help/supply#purchase-orders)                               |
| Status       | [Document state](/help/overview#common-fields)                             |
| Type         | [Document category](/help/supply#purchase-orders)                          |
| Subsidiary   | [Business unit](/help/supply#purchase-orders)                              |
| Firm order   | [Commitment behind the conversion](/help/planning#firm-orders)             |
| Run          | [Other calculation whose links you followed](/help/overview#common-fields) |

## Purchase lines

Check Lines to compare outstanding receipts on one document. Each row represents one [purchase line](/help/supply#purchase-orders).

| Field        | Meaning                                                       |
| ------------ | ------------------------------------------------------------- |
| Order number | [Document number](/help/supply#purchase-orders)               |
| Vendor       | [Supplier](/help/supply#purchase-orders)                      |
| Item         | [Material number](/help/supply#purchase-orders)               |
| Site         | [Facility number](/help/supply#purchase-orders)               |
| Ordered      | [Line amount](/help/supply#purchase-orders)                   |
| Received     | [Amount that arrived](/help/supply#purchase-orders)           |
| Issued       | [Issue time](/help/supply#purchase-orders)                    |
| Closed       | [Closing time](/help/supply#purchase-orders)                  |
| Requested    | [Requested time](/help/supply#purchase-orders)                |
| Promised     | [Commitment](/help/supply#purchase-orders)                    |
| Status       | [Line state](/help/supply#purchase-orders)                    |
| Line number  | [Business identifier](/help/supply#purchase-orders)           |
| Line         | [Position on the order](/help/supply#purchase-orders)         |
| Unit         | [Unit code](/help/supply#purchase-orders)                     |
| Demand pool  | [Group that can use the supply](/help/supply#purchase-orders) |
| Order status | [Document state](/help/supply#purchase-orders)                |
| Type         | [Document category](/help/supply#purchase-orders)             |
| Subsidiary   | [Business unit](/help/supply#purchase-orders)                 |
| Line closed  | [Line closing time](/help/supply#purchase-orders)             |

## Work orders

Use [Work orders](/work-orders) to compare planned output with completed units.
Each row shows one production job. For an open job the engine uses the remaining output and checks outstanding component needs separately.

| Field                      | Meaning                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| Order number               | Job number. Open it for the production steps and inputs.                                  |
| Item                       | [Output item number](/help/overview#common-fields)                                        |
| Site                       | [Production facility](/help/overview#common-fields)                                       |
| Ordered                    | Target output.                                                                            |
| Built                      | Amount already complete.                                                                  |
| Issued                     | Time the business issued the job.                                                         |
| Planned start              | Expected beginning of production.                                                         |
| Planned end                | Expected finish. The engine uses this date for the receipt when available.                |
| Required completion        | Job deadline. The engine uses this date for the receipt if the planned finish is missing. |
| Status                     | [Job state](/help/overview#common-fields)                                                 |
| Demand pool                | [Group that can use the output](/help/overview#common-fields)                             |
| Unit                       | [Output unit code](/help/overview#common-fields)                                          |
| Bill of materials revision | [Production instructions](/help/setup#bills-of-materials)                                 |
| Type                       | Job category.                                                                             |
| Subsidiary                 | Business unit on the job.                                                                 |

## Work order

Check Order for the job’s target and deadline before inspecting the steps.
This section shows one [work order](/help/supply#work-orders).

| Field                      | Meaning                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| ID                         | [Full record identifier](/help/overview#common-fields)                     |
| Order number               | [Job number](/help/supply#work-orders)                                     |
| Item                       | [Output item number](/help/supply#work-orders)                             |
| Site                       | [Production facility](/help/supply#work-orders)                            |
| Ordered                    | [Target output](/help/supply#work-orders)                                  |
| Built                      | [Completed output](/help/supply#work-orders)                               |
| Issued                     | [Issue time](/help/supply#work-orders)                                     |
| Planned start              | [Expected production start](/help/supply#work-orders)                      |
| Planned end                | [Expected production finish](/help/supply#work-orders)                     |
| Required completion        | [Job deadline](/help/supply#work-orders)                                   |
| Status                     | [Job state](/help/supply#work-orders)                                      |
| Demand pool                | [Group that can use the output](/help/supply#work-orders)                  |
| Unit                       | [Output unit code](/help/supply#work-orders)                               |
| Bill of materials revision | [Production instructions](/help/supply#work-orders)                        |
| Type                       | [Job category](/help/supply#work-orders)                                   |
| Subsidiary                 | [Business unit](/help/supply#work-orders)                                  |
| Firm order                 | [Commitment behind the conversion](/help/planning#firm-orders)             |
| Run                        | [Other calculation whose links you followed](/help/overview#common-fields) |

## Work operations

Use Operations to locate the step that needs material. Each row shows one operation on the job.

| Field          | Meaning                                                                |
| -------------- | ---------------------------------------------------------------------- |
| Number         | [Step identifier](/help/setup#bill-operations)                         |
| Work center    | [Production area](/help/setup#bill-operations)                         |
| Setup time     | [Preparation time](/help/setup#bill-operations)                        |
| Run rate       | [Hourly output](/help/setup#bill-operations)                           |
| Quantity       | Target amount for this step with its unit.                             |
| Planned start  | Expected start of this step.                                           |
| Planned end    | Expected finish of this step.                                          |
| Status         | [Step state](/help/setup#bill-operations)                              |
| Line           | [Position in sequence](/help/setup#bill-operations)                    |
| Type           | [Step category](/help/setup#bill-operations)                           |
| Optional       | [Whether the instructions allow a choice](/help/setup#bill-operations) |
| Bill operation | [Original step in the bill revision](/help/setup#bill-operations)      |

## Work components

Use Components to check the remaining inputs of an existing job. Each row represents one material line on an operation.

| Field             | Meaning                                                        |
| ----------------- | -------------------------------------------------------------- |
| Item              | [Component number](/help/setup#bill-components)                |
| Quantity per unit | [Input per output unit](/help/setup#bill-components)           |
| Scrap allowance   | [Extra percentage for losses](/help/setup#bill-components)     |
| Operation         | [Step that needs the input](/help/setup#bill-components)       |
| Expected          | Total input amount before scrap.                               |
| Consumed          | Amount already used.                                           |
| Number            | [Material line identifier](/help/setup#bill-components)        |
| Line              | [Position within the step](/help/setup#bill-components)        |
| Unit              | [Input unit code](/help/setup#bill-components)                 |
| Type              | [Material line category](/help/setup#bill-components)          |
| Status            | [Line state](/help/setup#bill-components)                      |
| Requirement       | [Need on the step](/help/setup#bill-components)                |
| Role              | [How material serves that need](/help/setup#bill-components)   |
| Demand pool       | [Group that can use this supply](/help/overview#common-fields) |
| Bill component    | [Original input line](/help/setup#bill-components)             |

For an open input, the engine adds the scrap allowance to Expected and subtracts Consumed.
It uses the operation start, then the job start, then the planning date if both starts are missing.

## Transfers

Use [Transfers](/transfers) to distinguish stock in transit from stock the source still needs to send.
Each row combines one transfer line with its order.
The engine separates amounts in transit from amounts awaiting dispatch. Only the latter still need material at the source.

| Field              | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| Order number       | Document number. Open it for the header and lines.             |
| Source site        | Sending facility.                                              |
| Destination site   | Receiving facility.                                            |
| Item               | [Material number](/help/overview#common-fields)                |
| Ordered            | Amount on this line in its original unit.                      |
| Fulfilled          | Amount already sent.                                           |
| Received           | Amount that arrived at the destination.                        |
| Issued             | Time the business issued the order.                            |
| Dispatch           | Departure time from the source.                                |
| Delivery           | Arrival time at the destination.                               |
| Status             | [Line state](/help/overview#common-fields)                     |
| Line number        | Business identifier for this line.                             |
| Line               | Position within the document.                                  |
| Unit               | [Unit code](/help/overview#common-fields)                      |
| Demand pool        | [Group that can use this supply](/help/overview#common-fields) |
| Order status       | [Document state](/help/overview#common-fields)                 |
| Type               | Document category.                                             |
| Requires inventory | Whether the item must have a stock unit.                       |

## Transfer

Check Order to confirm the route and dates that apply to all lines.
This section shows one [transfer header](/help/supply#transfers).

| Field            | Meaning                                                                    |
| ---------------- | -------------------------------------------------------------------------- |
| ID               | [Full record identifier](/help/overview#common-fields)                     |
| Order number     | [Document number](/help/supply#transfers)                                  |
| Source site      | [Sending facility](/help/supply#transfers)                                 |
| Destination site | [Receiving facility](/help/supply#transfers)                               |
| Issued           | [Issue time](/help/supply#transfers)                                       |
| Dispatch         | [Departure time](/help/supply#transfers)                                   |
| Delivery         | [Arrival time](/help/supply#transfers)                                     |
| Status           | [Document state](/help/overview#common-fields)                             |
| Type             | [Document category](/help/supply#transfers)                                |
| Run              | [Other calculation whose links you followed](/help/overview#common-fields) |

## Transfer lines

Use Lines to compare movements on one order. Each row shows one [transfer line](/help/supply#transfers).

| Field              | Meaning                                                 |
| ------------------ | ------------------------------------------------------- |
| Order number       | [Document number](/help/supply#transfers)               |
| Source site        | [Sending facility](/help/supply#transfers)              |
| Destination site   | [Receiving facility](/help/supply#transfers)            |
| Item               | [Material number](/help/supply#transfers)               |
| Ordered            | [Line amount](/help/supply#transfers)                   |
| Fulfilled          | [Amount sent](/help/supply#transfers)                   |
| Received           | [Amount that arrived](/help/supply#transfers)           |
| Issued             | [Issue time](/help/supply#transfers)                    |
| Dispatch           | [Departure time](/help/supply#transfers)                |
| Delivery           | [Arrival time](/help/supply#transfers)                  |
| Status             | [Line state](/help/supply#transfers)                    |
| Line number        | [Business identifier](/help/supply#transfers)           |
| Line               | [Position on the order](/help/supply#transfers)         |
| Unit               | [Unit code](/help/supply#transfers)                     |
| Demand pool        | [Group that can use the supply](/help/supply#transfers) |
| Order status       | [Document state](/help/supply#transfers)                |
| Type               | [Document category](/help/supply#transfers)             |
| Requires inventory | [Stock unit requirement](/help/supply#transfers)        |

## Allocations

Use [Allocations](/allocations) to check why a supply must serve a particular need.
Each row combines a reservation line with its header.
The engine matches the unused balance of active, unexpired reservations before assigning free supply.

| Field              | Meaning                                                       |
| ------------------ | ------------------------------------------------------------- |
| Number             | Reservation number.                                           |
| Item               | [Reserved material](/help/overview#common-fields)             |
| Quantity           | Amount the reservation sets aside.                            |
| Supply             | Source of the reserved units.                                 |
| Demand             | Recipient of the reserved units.                              |
| Status             | State of the reservation as a whole.                          |
| Line number        | Business identifier for the reservation line.                 |
| Line               | Position within the reservation.                              |
| Unit               | [Unit code](/help/overview#common-fields)                     |
| Line status        | State of this individual reservation line.                    |
| Consumed           | Amount already used.                                          |
| Site               | [Facility number](/help/overview#common-fields)               |
| Demand pool        | [Group that can use the supply](/help/overview#common-fields) |
| Requires inventory | Whether the item must have a stock unit.                      |
| Reference number   | Related business reference.                                   |
| Created            | Time the reservation began.                                   |
| Line created       | Time the business added this line.                            |
| Type               | Reservation category.                                         |
