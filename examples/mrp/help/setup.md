Check [item rules](/help/setup#planning-policy) for quantities and [sources](/help/setup#sources) for supply choices.
Compare [stock](/help/setup#stock), [production instructions](/help/setup#bills-of-materials) and [calendars](/help/setup#calendars) when timing looks wrong.

## Items

Use [Items](/items) to compare planning rules across facilities.
Each row joins one item to one site policy. Open Number to inspect its stock and production instructions.

| Field                           | Meaning                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| Number                          | [Product identifier](/help/setup#item)                             |
| Name                            | [Product name](/help/setup#item)                                   |
| Site                            | [Facility number](/help/setup#planning-policy)                     |
| Planning method                 | [Replenishment rule](/help/setup#planning-policy)                  |
| Lot sizing rule                 | [Batch calculation](/help/setup#planning-policy)                   |
| Fixed order quantity            | [Standard batch size](/help/setup#planning-policy)                 |
| Period                          | [Grouping window](/help/setup#planning-policy)                     |
| Maximum stock                   | [Replenishment target](/help/setup#planning-policy)                |
| Safety stock                    | [Reserve amount](/help/setup#planning-policy)                      |
| Reorder point                   | [Replenishment threshold](/help/setup#planning-policy)             |
| Time fence                      | [Earliest release limit](/help/setup#planning-policy)              |
| Safety stock policy             | [Reserve protection](/help/setup#planning-policy)                  |
| Phantom                         | [Expansion without a separate lot](/help/setup#planning-policy)    |
| Pool isolated                   | [Whether inputs keep the parent pool](/help/setup#planning-policy) |
| Engineering definition required | [Hold for engineering review](/help/setup#planning-policy)         |
| Receiving time                  | [Working days before use](/help/setup#planning-policy)             |
| Reschedule in dampener          | [Tolerance for earlier receipts](/help/setup#planning-policy)      |
| Reschedule out dampener         | [Tolerance for later receipts](/help/setup#planning-policy)        |
| Consume forecast backward       | [Earlier days to match sales](/help/setup#planning-policy)         |
| Consume forecast forward        | [Later days to match sales](/help/setup#planning-policy)           |
| Type                            | [Product category](/help/setup#item)                               |
| Status                          | [Product state](/help/setup#item)                                  |
| Stock unit                      | [Inventory measure](/help/setup#item)                              |
| Purchase unit                   | [Buying measure](/help/setup#item)                                 |
| Sales unit                      | [Selling measure](/help/setup#item)                                |
| Consumption unit                | [Material use measure](/help/setup#item)                           |
| Has stock unit                  | [Presence of an inventory unit](/help/setup#item)                  |

## Item

Check Item to confirm the product and its units before comparing order and planning quantities.
These fields come from the product record.

| Field            | Meaning                                                |
| ---------------- | ------------------------------------------------------ |
| ID               | [Full record identifier](/help/overview#common-fields) |
| Number           | Business identifier for the product.                   |
| Name             | Product description.                                   |
| Type             | Product category.                                      |
| Status           | Current state of the product.                          |
| Stock unit       | Unit for inventory balances.                           |
| Purchase unit    | Unit for buying.                                       |
| Sales unit       | Unit for selling.                                      |
| Consumption unit | Unit for material use.                                 |
| Has stock unit   | Whether the product has an inventory unit.             |

## Planning policy

Check Planning policy when a proposal has an unexpected size or date.
Each section shows the rules for this item at one facility. Policy quantities use the base unit.

| Field                           | Meaning                                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Site                            | [Facility number](/help/overview#common-fields)                                                                   |
| Planning method                 | How the engine decides when to replenish.                                                                         |
| Lot sizing rule                 | How the engine chooses a batch size.                                                                              |
| Fixed order quantity            | Standard batch size. The planner can repeat batches to cover a material shortage.                                 |
| Period                          | Length of the grouping window in calendar days.                                                                   |
| Maximum stock                   | Target for the Minimum and maximum rule.                                                                          |
| Safety stock                    | Reserve for the common demand pool. The engine checks free supply and expected receipts before planning a refill. |
| Reorder point                   | Threshold for replenishment. The engine proposes supply at or below this level.                                   |
| Time fence                      | Earliest new release in calendar days from the snapshot date.                                                     |
| Safety stock policy             | How the engine protects the reserve and reports shortages.                                                        |
| Phantom                         | The engine expands the assembly into component needs without creating a separate production lot.                  |
| Pool isolated                   | The component keeps its parent’s pool. Otherwise it uses the common pool.                                         |
| Engineering definition required | The engine holds outstanding demand for engineering review and proposes no new supply.                            |
| Receiving time                  | Working days at the destination before material becomes usable.                                                   |
| Reschedule in dampener          | Number of calendar days earlier a receipt can move before the engine suggests a change.                           |
| Reschedule out dampener         | Number of calendar days later a receipt can move before the engine suggests a change.                             |
| Consume forecast backward       | Days before the sales need date for [forecast consumption](/help/demand#forecasts).                               |
| Consume forecast forward        | Days after the sales need date for [forecast consumption](/help/demand#forecasts).                                |

| Planning method | Meaning                                                                       |
| --------------- | ----------------------------------------------------------------------------- |
| MRP             | Plan for dated needs.                                                         |
| Reorder point   | Check the stock position once. This method creates no separate safety refill. |
| None            | Create no new supply.                                                         |

For the reorder point check, the engine adds free stock and dependable receipts through the calculation horizon after reservations.
It subtracts remaining needs due by the snapshot date.

| Lot sizing rule       | Meaning                                   |
| --------------------- | ----------------------------------------- |
| Lot for lot           | Start with the shortage.                  |
| Fixed order quantity  | Use standard batches.                     |
| Period order quantity | Combine needs within the grouping window. |
| Minimum and maximum   | Replenish toward Maximum stock.           |

| Safety stock policy | Meaning                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Soft                | Protect the reserve when assessing surplus or later receipts.                             |
| Hard                | Apply the same protection and report a shortage when the balance falls below the reserve. |

## Sources

Use [Sources](/sources) to check where a proposed lot can come from.
Each row describes a supply option for one item and destination. The item tab limits the list to that item.

| Field                      | Meaning                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Item                       | [Material number](/help/overview#common-fields)                                                                      |
| Site                       | [Receiving facility](/help/overview#common-fields)                                                                   |
| Type                       | How the site obtains the item.                                                                                       |
| Priority                   | Lower numbers take precedence among timely sources. If all options run late, the engine favors earlier availability. |
| Vendor                     | Supplier for a purchase.                                                                                             |
| Source site                | Dispatch facility for a transfer.                                                                                    |
| Bill of materials revision | [Specific version of the instructions](/help/setup#bills-of-materials)                                               |
| Lead time                  | Source allowance in working days for purchases and production. Transfers use calendar days in transit.               |
| Minimum                    | Smallest order amount. This limit can raise a proposal.                                                              |
| Multiple                   | Allowed quantity increment. The engine rounds up to meet it.                                                         |
| Expires                    | Last date the engine can consider the source.                                                                        |
| Active                     | Whether the engine can consider this option.                                                                         |
| Bill of materials          | [Production instructions](/help/setup#bills-of-materials)                                                            |

| Type     | Meaning                     |
| -------- | --------------------------- |
| Buy      | Purchase from a vendor.     |
| Make     | Produce at the site.        |
| Transfer | Move from another facility. |

For production, the engine can estimate the time for a quantity from setup and run times. The destination calendar also affects receipt.

## Stock

Use Stock on an item to see where inventory sits and whether a balance needs review.
Each row shows one inventory record. The total on hand can include units the plan cannot use.

| Field                     | Meaning                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| Inventory number          | Business identifier for the balance.                                                           |
| Site                      | [Facility number](/help/overview#common-fields)                                                |
| Location                  | Storage point within the facility.                                                             |
| Quantity                  | Amount in the inventory unit.                                                                  |
| Status                    | State of the balance. The engine also checks location eligibility and lot validity.            |
| Lot                       | Batch identifier. The engine excludes the lot from the start of its expiration date.           |
| Demand pool               | [Group that can use the stock](/help/overview#common-fields)                                   |
| Type                      | Inventory category.                                                                            |
| Composite                 | Whether this record groups inventory.                                                          |
| Requires inventory        | Whether the item needs a stock unit.                                                           |
| Requires composite parent | Any parent must group inventory at the same location. Yes alone does not mean a parent exists. |

| Status     | Meaning                                                           |
| ---------- | ----------------------------------------------------------------- |
| Active     | Stock that can count toward supply if it passes the other checks. |
| Inspection | Stock on hold for review.                                         |
| Defective  | Damaged stock.                                                    |

## Bills of materials

Use [Bills of materials](/bills-of-materials) to find the production instructions for an item.
Each row describes one revision of a bill. The Bill of materials tab on an item shows its revisions.

| Field             | Meaning                                                                       |
| ----------------- | ----------------------------------------------------------------------------- |
| Revision number   | Business identifier for the version. Open it to inspect its steps and inputs. |
| Item              | [Output item number](/help/overview#common-fields)                            |
| Site              | [Production facility](/help/overview#common-fields)                           |
| Status            | Current state of the version.                                                 |
| Revision          | Version code within the bill.                                                 |
| Bill of materials | Number of the production instructions.                                        |
| Name              | Description of the bill.                                                      |

## Bill of materials

Check this section to confirm which instructions the Operations, Components and Structure tabs describe.
The record shows one [bill revision](/help/setup#bills-of-materials).

| Field             | Meaning                                                |
| ----------------- | ------------------------------------------------------ |
| ID                | [Full record identifier](/help/overview#common-fields) |
| Revision number   | [Version identifier](/help/setup#bills-of-materials)   |
| Item              | [Output item number](/help/setup#bills-of-materials)   |
| Site              | [Production facility](/help/setup#bills-of-materials)  |
| Status            | [Version state](/help/setup#bills-of-materials)        |
| Revision          | [Version code](/help/setup#bills-of-materials)         |
| Bill of materials | [Bill number](/help/setup#bills-of-materials)          |
| Name              | [Bill description](/help/setup#bills-of-materials)     |

## Bill operations

Use Operations to read the production sequence. Each row describes one step from the revision.

| Field       | Meaning                                              |
| ----------- | ---------------------------------------------------- |
| Number      | Business identifier for the step.                    |
| Work center | Name of the production area.                         |
| Setup time  | Preparation time for this step.                      |
| Run rate    | Output per hour in the displayed unit.               |
| Status      | Current state of the step.                           |
| Line        | Position in the production sequence.                 |
| Type        | Category of operation.                               |
| Optional    | Whether the instructions mark this step as a choice. |

## Bill components

Use Components to identify the inputs for each production step.
Each row describes a material line from an operation on the revision.

| Field             | Meaning                                                              |
| ----------------- | -------------------------------------------------------------------- |
| Item              | [Component number](/help/overview#common-fields)                     |
| Quantity per unit | Input amount for one unit of output before scrap.                    |
| Scrap allowance   | Extra percentage the engine adds to the input amount.                |
| Operation         | [Step that needs the material](/help/setup#bill-operations)          |
| Number            | Business identifier for the material line.                           |
| Line              | Position within the operation.                                       |
| Unit              | [Input unit code](/help/overview#common-fields)                      |
| Type              | Material line category.                                              |
| Status            | Current state of this line.                                          |
| Requirement       | Name of the need on the operation.                                   |
| Role              | How the material serves that need. Input means the step consumes it. |

## Structure

Use Structure to follow an assembly down to its components.
Each box shows one item. Each line runs from a parent to a component in the bill.
The graph starts with the open revision. For a child it follows the first matching revision at the same site.
Check [Sources](/sources) for supply choices and Pegging for actual assignments.

## Structure details

Select a box or line to see what the bill specifies for that part.
Details takes its fields from the selected item, revision or component line.

A box shows the item name and any linked version.

| Field    | Meaning                                          |
| -------- | ------------------------------------------------ |
| Name     | [Item name](/help/setup#item)                    |
| Revision | [Linked version](/help/setup#bills-of-materials) |

Select a box with a revision to see these fields. A box without one shows Record and Name.

| Field             | Meaning                                               |
| ----------------- | ----------------------------------------------------- |
| Record            | [Item record](/help/setup#item)                       |
| Revision number   | [Version identifier](/help/setup#bills-of-materials)  |
| Item              | [Output item number](/help/setup#bills-of-materials)  |
| Site              | [Production facility](/help/setup#bills-of-materials) |
| Status            | [Version state](/help/setup#bills-of-materials)       |
| Revision          | [Version code](/help/setup#bills-of-materials)        |
| Bill of materials | [Bill number](/help/setup#bills-of-materials)         |
| Name              | [Bill description](/help/setup#bills-of-materials)    |

A line shows the input amount per output unit. Select it for the component fields.

| Field             | Meaning                                                      |
| ----------------- | ------------------------------------------------------------ |
| Item              | [Component number](/help/setup#bill-components)              |
| Quantity per unit | [Input per output unit](/help/setup#bill-components)         |
| Scrap allowance   | [Extra percentage for losses](/help/setup#bill-components)   |
| Operation         | [Step that needs the input](/help/setup#bill-components)     |
| Number            | [Material line identifier](/help/setup#bill-components)      |
| Line              | [Position within the step](/help/setup#bill-components)      |
| Unit              | [Input unit code](/help/setup#bill-components)               |
| Type              | [Material line category](/help/setup#bill-components)        |
| Status            | [Line state](/help/setup#bill-components)                    |
| Requirement       | [Need on the step](/help/setup#bill-components)              |
| Role              | [How material serves that need](/help/setup#bill-components) |

## Calendars

Use [Calendars](/calendars) to check the normal working week for planning.
Each row shows one calendar. Individual exceptions can change the working days the engine uses.

| Field        | Meaning                                    |
| ------------ | ------------------------------------------ |
| Code         | Calendar identifier.                       |
| Name         | Calendar description.                      |
| Working days | Regular weekdays when work can take place. |
| Active       | Whether the calendar is active.            |
| Time zone    | Local time reference for the calendar.     |
