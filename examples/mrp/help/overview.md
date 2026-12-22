## What needs attention?

Material requirements planning (MRP) compares what you need with stock and expected receipts.
Use it to find missing material, see which orders depend on it and check when supply can arrive.

The app shows planning results alongside inventory balances, orders, forecasts and planning rules.
A run means one planning calculation. The main planning pages use the published run. Open [Runs](/runs) to inspect earlier results and simulations.
A simulation shows a trial plan. A snapshot records the inputs at one point in time. The order and setup lists show the accompanying records, which can reflect later changes.
An action message recommends a review. It changes no orders.

## Work with live data

When the app uses saved files, you can explore the results. Connect to the planning service to use these actions.

1. If [Items](/items) is empty, choose Load demo catalog. On [Sales orders](/sales-orders), choose Generate demand. Select a site and start date. Preview the counts before you choose Load. Back lets you change the form.
2. Review [Forecasts](/forecasts). Choose a site and scenario. [Edit or upload quantities](/help/demand#forecasts) and save your work.
3. On [Planned orders](/) or [Runs](/runs), choose Run MRP. Check the snapshot time, horizon in days and forecast scenario. Turn on Simulation for a trial that leaves the published plan in place.
4. Run MRP. The calculation continues if you close the page. Review the status, counts and warnings. Choose Open run to inspect the results.
5. Open a planned order from the published run. Choose Firm and check the item, quantity and dates. Confirm to open the new firm order. If another plan has replaced this one, reload the page and review the new proposals.
6. On a firm order, choose Convert. Check the details before you confirm. Review the order type, any change in availability and any inputs the service assigned to an operation by default. Choose Open order to see the purchase order, work order or transfer.

## Read the plan

1. Open [Action messages](/action-messages). Start with shortages and delays that affect customer promises.
2. Find the item in [Requirements](/requirements). Compare the need date with full coverage. Open a need date to see its sources.
3. Use [Pegging](/help/pegging#pegging-graph) to follow links from demand to supply. Trace forward to see who depends on a receipt.
4. Compare [Planned orders](/) with [Firm orders](/firm-orders) and existing [supply](/help/supply#purchase-orders). See the sequence on the [Timeline](/timeline).
5. Check [sales](/sales-orders) and [forecasts](/forecasts) for the original demand. Check [Items](/items) and [Sources](/sources) for the rules behind a proposal.

Turn on Show help in the user menu for links beside headings. Use Back to return.
See the [glossary](/help/glossary) for short definitions.

## Common fields

Read the item, site and demand pool together before you compare quantities.
Use Columns to show extra fields. Lists omit columns with no values. Details omit empty fields.

| Field       | Meaning                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ID          | Details shows the full record identifier. Other views show the last eight characters.                                          |
| Item        | Material number. Open it for policies and stock.                                                                               |
| Site        | Facility number where the need occurs or supply arrives.                                                                       |
| Demand pool | Group of needs that can use the supply. The common pool serves shared needs.                                                   |
| Quantity    | Amount with its unit. Planning results use the base unit for the item’s family of units. Original records can use other units. |
| Unit        | Unit code on the original record.                                                                                              |
| Run         | Saved calculation by snapshot time and status. Follow it to compare results.                                                   |
| Status      | Current state of a record or line. A document and its lines can have different states.                                         |

Check the state of each order and line separately.

| Order or line status | Meaning                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| Open                 | The document or line can still have outstanding work. Check remaining amounts before counting demand or supply. |
| Closed               | The document or line has ended. Its quantities can still appear on the order pages.                             |
