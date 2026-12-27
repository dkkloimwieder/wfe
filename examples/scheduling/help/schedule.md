Compare [orders](/help/schedule#orders) with [exceptions](/help/schedule#exceptions) to find delays.
Locate the work on the [schedule](/help/schedule#resource-schedule) or [dispatch list](/help/schedule#dispatch-list). Compare [runs](/help/schedule#runs) for different assumptions.

## Resource schedule

Use the [schedule](/) to see which work occupies each shift.
Each bar shows one continuous booking from the selected run. One operation can have several bars.
The Schedule tab limits bookings to the open order or resource.
The live resource schedule fits the whole run if the opening days show no bookings in the first screen of rows.

Choose the row grouping that matches your question.

| Schedule rows | Meaning                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| By resource   | Expand a group to see individual resources. A group booking stays on the group.                                     |
| By order      | Expand an order to see its operations. The summary spans the earliest start through the latest end, including gaps. |

| Field               | Meaning                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Resource            | Group or individual that takes the booking.                                                    |
| Order and operation | Order, then operation line and assignment. Hover over an unscheduled row label for the reason. |

Each bar represents an order number or short identifier and an operation line. Short bars can omit the label.

| Booking phases  | Meaning                                                       |
| --------------- | ------------------------------------------------------------- |
| Setup           | [Preparation before production](/help/schedule#dispatch-list) |
| Run             | [Production time](/help/schedule#dispatch-list)               |
| Nonworking time | Gaps in the assigned resource calendar.                       |

Dependencies connect the last booking of a step to the first booking of the next step on that order.
Both ends must appear in the view. The lines omit material links between orders.

| Dependencies | Meaning                                                                   |
| ------------ | ------------------------------------------------------------------------- |
| All          | All visible connections between steps.                                    |
| On hover     | Connections for the order you point to or focus and the order you select. |

| Closed hours | Meaning                                                                                |
| ------------ | -------------------------------------------------------------------------------------- |
| Hide         | The default removes gaps with no booking and no working time on the calendars in view. |
| Show         | The complete time scale, including closed gaps.                                        |

Expanding groups or orders can change which hours remain. A closed resource can still show shading when another works.
Neither choice moves a booking. Fit time range restores the full range. Use the arrows to move through time and zoom to change the scale.

Inspect a bar for the operation behind that booking. Start and End cover the entire step.

| Field          | Meaning                                                             |
| -------------- | ------------------------------------------------------------------- |
| Resource       | [Assignment on the first booking](/help/schedule#dispatch-list)     |
| Start          | [Beginning of the step](/help/schedule#dispatch-list)               |
| End            | [Finish of the step](/help/schedule#dispatch-list)                  |
| Order          | [Job or proposal](/help/schedule#dispatch-list)                     |
| Item           | [Output item number](/help/schedule#dispatch-list)                  |
| Operation      | [Step number on the route](/help/schedule#dispatch-list)            |
| Order quantity | [Total order amount](/help/schedule#dispatch-list)                  |
| Setup          | [Preparation time](/help/schedule#dispatch-list)                    |
| Run            | [Production time](/help/schedule#dispatch-list)                     |
| Due            | [Order deadline](/help/schedule#dispatch-list)                      |
| Late           | [Delay past the latest finish](/help/schedule#dispatch-list)        |
| Status         | [Placement result](/help/schedule#dispatch-list)                    |
| Reason         | [Cause of delay or missing placement](/help/schedule#dispatch-list) |

Double-click a bar or focus it and press Enter to inspect its order.

## Dispatch list

Use the [dispatch list](/dispatch-list) to see the sequence of work and identify steps without bookings.
Each row comes from one operation result, including steps the scheduler could not place.
For work orders, the scheduler takes open steps with work remaining. It skips steps already in progress at the snapshot.
A resource tab lists only operations with bookings on that resource. A run tab uses that run.

| Field                       | Meaning                                                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resource                    | Code of the individual or group on the first booking. A blank can mean no booking.                                                                  |
| Start                       | Beginning of the scheduled step.                                                                                                                    |
| End                         | Finish of the step, including any pauses.                                                                                                           |
| Order                       | Work order or proposal. Open it for the route, the sequence of steps that makes the item.                                                           |
| Item                        | Output item number.                                                                                                                                 |
| Operation                   | Line number within the route.                                                                                                                       |
| Order quantity              | Amount on the [order](/help/schedule#orders). The step can have less work remaining.                                                                |
| Setup                       | Preparation time, excluding closed gaps.                                                                                                            |
| Run                         | Production time, excluding closed gaps. For a rate, divide remaining units by the product of hourly rate and efficiency. Round up to whole seconds. |
| Due                         | [Order deadline](/help/schedule#orders)                                                                                                             |
| Late                        | Time past the latest finish for this step. A dash can mean zero delay or no finish. Check Status.                                                   |
| Status                      | Whether the scheduler placed the step.                                                                                                              |
| Reason                      | Cause of a delay or failed placement. Check [exception types](/help/schedule#exception-types).                                                      |
| Work order operation        | Original job step number.                                                                                                                           |
| Bill of materials operation | Step number on the production instructions.                                                                                                         |
| Schedule run                | [Calculation behind the step](/help/overview#reading-values)                                                                                        |

A fixed production duration stays fixed. An unscheduled step can still show work estimates.
The scheduler works backward from Due and allows time for later steps and required waits.
A step can run late before Due.

| Status      | Meaning                                  |
| ----------- | ---------------------------------------- |
| Scheduled   | The scheduler found a time for the step. |
| Unscheduled | The step has no placement. Check Reason. |

Expand a row to inspect each continuous part of the booking.

| Field | Meaning                                      |
| ----- | -------------------------------------------- |
| Phase | Setup for preparation or Run for production. |
| Start | Beginning of this continuous booking.        |
| End   | Finish of this booking.                      |

A phase that allows pauses can span a shift break. Otherwise it needs one continuous opening.

## Operations

Check this order’s route for a missing or late step. Each row shows one saved operation in line order by default.

| Field                       | Meaning                                                             |
| --------------------------- | ------------------------------------------------------------------- |
| Resource                    | [Assignment on the first booking](/help/schedule#dispatch-list)     |
| Start                       | [Beginning of the step](/help/schedule#dispatch-list)               |
| End                         | [Finish of the step](/help/schedule#dispatch-list)                  |
| Operation                   | [Step number on the route](/help/schedule#dispatch-list)            |
| Setup                       | [Preparation time](/help/schedule#dispatch-list)                    |
| Run                         | [Production time](/help/schedule#dispatch-list)                     |
| Late                        | [Delay past the latest finish](/help/schedule#dispatch-list)        |
| Status                      | [Placement result](/help/schedule#dispatch-list)                    |
| Reason                      | [Cause of delay or missing placement](/help/schedule#dispatch-list) |
| Work order operation        | [Job step number](/help/schedule#dispatch-list)                     |
| Bill of materials operation | [Step on the production instructions](/help/schedule#dispatch-list) |

Expand a row for its [continuous bookings](/help/schedule#dispatch-list).

| Field | Meaning                                      |
| ----- | -------------------------------------------- |
| Phase | Setup for preparation or Run for production. |
| Start | Beginning of this continuous booking.        |
| End   | Finish of this booking.                      |

## Orders

Use [Orders](/orders) to separate complete schedules from orders that still need work.
Each row combines one order in the run with its operation results.

| Field                | Meaning                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Order                | Work order number or the last eight characters of a proposal identifier.                                                                 |
| Source type          | Origin of the work.                                                                                                                      |
| Item                 | Output item number.                                                                                                                      |
| Quantity             | Order amount with the item’s base unit label.                                                                                            |
| Earliest start       | Release limit. Proposals use the start of the release date.                                                                              |
| Due                  | Required completion time for a job, or the horizon end if none exists. Proposals use midnight at the start of the receipt date.          |
| Scheduled finish     | End of the final step when every step has a schedule.                                                                                    |
| Late                 | Final step’s [delay](/help/schedule#dispatch-list) for a complete schedule. Check Late finish in Exceptions for a missed order deadline. |
| Operations scheduled | Number of steps with a schedule.                                                                                                         |
| Operations total     | Number of step results for this order.                                                                                                   |
| Status               | How much of the route the scheduler placed.                                                                                              |
| Reason               | Distinct explanations for unscheduled steps. With no steps, the app uses order messages.                                                 |
| Site                 | [Facility number](/help/overview#reading-values)                                                                                         |
| Priority             | Order rank. Lower numbers mean greater urgency when a policy uses this field.                                                            |
| Schedule run         | [Calculation behind the order](/help/overview#reading-values)                                                                            |

| Source type   | Meaning                                                 |
| ------------- | ------------------------------------------------------- |
| Work order    | Existing production job.                                |
| Firm order    | Commitment that preserves a material planning proposal. |
| Planned order | Production proposal from material planning.             |

| Status              | Meaning                                                     |
| ------------------- | ----------------------------------------------------------- |
| Scheduled           | Every step has a schedule.                                  |
| Partially scheduled | Only some steps have a schedule.                            |
| Unscheduled         | No step has a schedule. This includes orders with no steps. |

## Order

Use Order to confirm the source and deadline before comparing its tabs. The record draws on one [Orders row](/help/schedule#orders).

| Field                | Meaning                                                 |
| -------------------- | ------------------------------------------------------- |
| ID                   | [Full record identifier](/help/overview#reading-values) |
| Order                | [Job or proposal](/help/schedule#orders)                |
| Source type          | [Origin of the work](/help/schedule#orders)             |
| Item                 | [Output item number](/help/schedule#orders)             |
| Quantity             | [Order amount](/help/schedule#orders)                   |
| Earliest start       | [Release limit](/help/schedule#orders)                  |
| Due                  | [Order deadline](/help/schedule#orders)                 |
| Scheduled finish     | [End of the final step](/help/schedule#orders)          |
| Late                 | [Delay on the final step](/help/schedule#orders)        |
| Operations scheduled | [Steps with a schedule](/help/schedule#orders)          |
| Operations total     | [Steps in the result](/help/schedule#orders)            |
| Status               | [Extent of scheduling](/help/schedule#orders)           |
| Reason               | [Explanation for missing steps](/help/schedule#orders)  |
| Site                 | [Facility number](/help/schedule#orders)                |
| Priority             | [Order rank](/help/schedule#orders)                     |
| Schedule run         | [Calculation behind this result](/help/schedule#orders) |

## Exceptions

Use [Exceptions](/exceptions) to find the cause of a problem. Each row shows one engine message.
One operation can trigger several messages. An order tab limits the list to that order.

| Field        | Meaning                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Type         | [Condition to investigate](/help/schedule#exception-types)                                                                |
| Order        | [Affected job or proposal](/help/schedule#orders)                                                                         |
| Operation    | [Step on the route](/help/schedule#dispatch-list)                                                                         |
| Resource     | Individual or group in the message. Otherwise the app uses the first booking’s assignment when available.                 |
| Time         | Previous start, operation finish or start of the load period, depending on the problem. Some problems have no event time. |
| Reason       | Explanation of this problem.                                                                                              |
| Schedule run | [Calculation behind the message](/help/overview#reading-values)                                                           |

## Exception types

Read Reason alongside Type. Look for the first affected step before investigating later delays.

| Type                    | Meaning and what to check                                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Past due start          | The earlier plan placed the start before the snapshot. Check whether the previous plan still applies.                                                 |
| Insufficient lead time  | The step would finish late even without material delays or competition for capacity. Check release time and route length.                             |
| Material delayed        | Material readiness pushed the step past its limit. Check the arrival time.                                                                            |
| Expired lot             | An input lot expires before the operation starts.                                                                                                     |
| Material unavailable    | The scheduler lacks reliable supply timing for required material. Check missing quantities and uncertain receipts.                                    |
| Predecessor delayed     | An earlier step passed its delay downstream. Trace the preceding work.                                                                                |
| Predecessor unscheduled | A required earlier step has no schedule. Find its reason first.                                                                                       |
| Capacity constrained    | Waiting for a free resource made the step late. Check competing bookings.                                                                             |
| No qualified resource   | No eligible resource offers working time. Check active group members and their shifts.                                                                |
| No fit in horizon       | The step cannot fit before the scheduling cutoff. Check shifts, waits and the remaining time.                                                         |
| Capacity overload       | Bookings demand more time than the resource or group offers in a load period. Compare [Load](/load) with shifts.                                      |
| Late finish             | The final step ends after the order deadline. Compare End with Due.                                                                                   |
| Invalid data            | A problem with the order or its route kept the order out of scheduling. Check Reason. A step needs an hourly production rate or a fixed run duration. |

## Runs

Compare [Runs](/runs) to see how assumptions affect timing. Each row records one scheduling calculation.
Open Snapshot for that run’s schedule, dispatch list, orders, exceptions and load.

| Field              | Meaning                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Snapshot           | Starting instant for scheduling. Work cannot start earlier.                                                             |
| Status             | State of the calculation.                                                                                               |
| Simulation         | Whether the calculation is a trial. Trials leave the published schedule in place.                                       |
| Capacity mode      | How work competes for resources.                                                                                        |
| Direction          | Placement direction. Forward seeks early finishes.                                                                      |
| Priority policy    | Ranking rule for ready work in finite mode.                                                                             |
| Material checks    | Whether external material readiness can delay or block work.                                                            |
| Horizon end        | Last time available to place work.                                                                                      |
| Started            | Time the calculation began.                                                                                             |
| Completed          | Time the calculation finished.                                                                                          |
| Planning time zone | Local time reference for dates and shifts.                                                                              |
| Admission sequence | Order in which the scheduler accepted calculations.                                                                     |
| Engine version     | Version of the scheduling software.                                                                                     |
| Fail fast          | Whether an order data fault stops the calculation. Otherwise the scheduler can skip that order and report Invalid data. |

| Status    | Meaning                                             |
| --------- | --------------------------------------------------- |
| Published | Current schedule for the main pages.                |
| Completed | Finished calculation. Check Simulation for a trial. |

| Capacity mode | Meaning                                                                              |
| ------------- | ------------------------------------------------------------------------------------ |
| Finite        | The scheduler reserves an individual resource and avoids overlapping work on it.     |
| Infinite      | The scheduler allows overlaps and can book a group. Use this mode to find overloads. |

Both modes respect working time.

| Priority policy | Meaning                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| Due date        | Earlier deadlines come first.                                                                                      |
| Critical ratio  | Less time until Due per unit of remaining route work comes first. The calculation measures time from the snapshot. |

When material checks apply, the scheduler checks each input separately. Missing supply can block a step.
For a known external receipt it uses the receiving cutoff on the usable date. Stock on hand adds no wait.
If another scheduled order supplies the material, its final step must finish before the consuming step starts.

## Run

Use Run to confirm which assumptions produced the open tabs. It shows one [saved calculation](/help/schedule#runs).

| Field              | Meaning                                                 |
| ------------------ | ------------------------------------------------------- |
| ID                 | [Full record identifier](/help/overview#reading-values) |
| Snapshot           | [Starting instant](/help/schedule#runs)                 |
| Status             | [Calculation state](/help/schedule#runs)                |
| Simulation         | [Trial indicator](/help/schedule#runs)                  |
| Capacity mode      | [Resource sharing rule](/help/schedule#runs)            |
| Direction          | [Placement direction](/help/schedule#runs)              |
| Priority policy    | [Ranking rule](/help/schedule#runs)                     |
| Material checks    | [Treatment of material readiness](/help/schedule#runs)  |
| Horizon end        | [Scheduling cutoff](/help/schedule#runs)                |
| Started            | [Calculation start](/help/schedule#runs)                |
| Completed          | [Calculation finish](/help/schedule#runs)               |
| Planning time zone | [Local time reference](/help/schedule#runs)             |
| Admission sequence | [Acceptance order](/help/schedule#runs)                 |
| Engine version     | [Scheduling software version](/help/schedule#runs)      |
| Fail fast          | [Response to invalid orders](/help/schedule#runs)       |
