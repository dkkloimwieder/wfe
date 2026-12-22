## Demand types

Read Demand on a [requirement](/help/planning#requirements) to see why material matters.
The field often shows a record number. Open that record and check the line or release before comparing amounts.

| Demand type        | Meaning and what to check                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Sales order line   | Open customer demand outside scheduled releases. Compare Ordered with Fulfilled and check Promised.                                     |
| Sales release      | Part of a line with its own date. Check Sales release and Need date before using the line promise.                                      |
| Forecast           | Expected demand left after sales reduce the forecast. Check the scenario and consumption window.                                        |
| Work component     | Remaining material input of an existing job. Check consumption and the operation start.                                                 |
| Transfer line      | Stock at the sending site for the amount still awaiting dispatch. Check how much has already left.                                      |
| Frozen line        | Component or dispatch need that a firm order preserves. Compare [Frozen lines](/help/planning#frozen-lines) with the original proposal. |
| Planned work order | Components for a proposed job at release. Check the bill revision and scrap allowance.                                                  |
| Planned transfer   | Stock at the source on release. Compare dispatch with the destination’s arrival date.                                                   |

Safety stock protects a reserve. A Safety stock refill can create a proposal without a customer assignment.

## Sales orders

Use [Sales orders](/sales-orders) to compare customer commitments with fulfillment.
Each row combines one sales line with its order header. A scheduled release can have its own need date.

| Field        | Meaning                                                                              |
| ------------ | ------------------------------------------------------------------------------------ |
| Order number | Document number. Open it for the header and lines.                                   |
| Customer     | Buyer name.                                                                          |
| Item         | [Material number](/help/overview#common-fields)                                      |
| Site         | [Facility number](/help/overview#common-fields)                                      |
| Ordered      | Amount on this line in its original unit.                                            |
| Fulfilled    | Amount already supplied to the customer.                                             |
| Issued       | Time the business issued the order.                                                  |
| Requested    | Time the customer requested.                                                         |
| Promised     | Customer commitment. For the line date the engine prefers this time, then Requested. |
| Status       | [Line state](/help/overview#common-fields)                                           |
| Line number  | Business identifier for this line.                                                   |
| Line         | Position within the document.                                                        |
| Unit         | [Unit code](/help/overview#common-fields)                                            |
| Demand pool  | [Group that can use this supply](/help/overview#common-fields)                       |
| Order status | [Document state](/help/overview#common-fields)                                       |
| Type         | Document category.                                                                   |
| Subsidiary   | Business unit on the document.                                                       |

## Sales order

Check Order to confirm the buyer and facility for all lines.
This section shows one header from the [sales records](/help/demand#sales-orders).

| Field        | Meaning                                                                    |
| ------------ | -------------------------------------------------------------------------- |
| ID           | [Full record identifier](/help/overview#common-fields)                     |
| Order number | [Document number](/help/demand#sales-orders)                               |
| Customer     | [Buyer](/help/demand#sales-orders)                                         |
| Site         | [Facility number](/help/demand#sales-orders)                               |
| Issued       | [Issue time](/help/demand#sales-orders)                                    |
| Status       | [Document state](/help/overview#common-fields)                             |
| Type         | [Document category](/help/demand#sales-orders)                             |
| Subsidiary   | [Business unit](/help/demand#sales-orders)                                 |
| Run          | [Other calculation whose links you followed](/help/overview#common-fields) |

## Sales lines

Use Lines to compare products on one sales document. Each row shows one [sales line](/help/demand#sales-orders) in line order.

| Field        | Meaning                                                    |
| ------------ | ---------------------------------------------------------- |
| Order number | [Document number](/help/demand#sales-orders)               |
| Customer     | [Buyer](/help/demand#sales-orders)                         |
| Item         | [Material number](/help/demand#sales-orders)               |
| Site         | [Facility number](/help/demand#sales-orders)               |
| Ordered      | [Line amount](/help/demand#sales-orders)                   |
| Fulfilled    | [Amount sent](/help/demand#sales-orders)                   |
| Issued       | [Issue time](/help/demand#sales-orders)                    |
| Requested    | [Requested time](/help/demand#sales-orders)                |
| Promised     | [Commitment](/help/demand#sales-orders)                    |
| Status       | [Line state](/help/demand#sales-orders)                    |
| Line number  | [Business identifier](/help/demand#sales-orders)           |
| Line         | [Position on the order](/help/demand#sales-orders)         |
| Unit         | [Unit code](/help/demand#sales-orders)                     |
| Demand pool  | [Group that can use the supply](/help/demand#sales-orders) |
| Order status | [Document state](/help/demand#sales-orders)                |
| Type         | [Document category](/help/demand#sales-orders)             |
| Subsidiary   | [Business unit](/help/demand#sales-orders)                 |

## Forecasts

Use [Forecasts](/forecasts) to check expected demand before the engine offsets sales.
Each row represents one forecast amount for a date in a scenario.

| Field       | Meaning                                                           |
| ----------- | ----------------------------------------------------------------- |
| Item        | [Material number](/help/overview#common-fields)                   |
| Site        | [Facility number](/help/overview#common-fields)                   |
| Bucket date | Day that carries the forecast.                                    |
| Quantity    | Original estimate with its unit.                                  |
| Scenario    | Forecast set. Compare it with Forecast scenario in [Runs](/runs). |
| Demand pool | [Group that can use this supply](/help/overview#common-fields)    |

For the same item and site, common pool sales reduce forecasts inside the [consumption window](/help/setup#planning-policy).
The engine uses both open and fulfilled quantities.
It starts with the nearest bucket on or before the sales need date, then works backward.
It then takes later buckets in date order. Only open sales and remaining forecast amounts create needs.
