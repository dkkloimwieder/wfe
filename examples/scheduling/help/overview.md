## What can finish on time?

Production scheduling shows when work can start, which resource can do it and where the schedule falls short.
A resource is a machine, person or other unit that can take work.
An operation is one step in an order.

The app reads saved results from the scheduling engine.
The engine combines open work, production proposals from material planning, operation requirements, resource assignments and shift calendars.
Each scheduling run records one calculation. The main pages show the published schedule. Open [Runs](/runs) to compare simulations.
A simulation lets you inspect a trial calculation. The app is read-only today. Changing a view leaves the schedule intact.

## Read the schedule

1. Start with [Orders](/orders). Check Status before you read Late. An incomplete order has no final finish here.
2. Open [Exceptions](/exceptions) to find what delayed or blocked the work.
3. Follow the order through the [Resource schedule](/). Compare the gaps between operations with the working shifts.
4. Open the [Dispatch list](/dispatch-list) for exact times. Expand an operation to separate preparation from production.
5. Check [Load](/load) for competing work. Open [Resources](/resources) and [Shift calendars](/shift-calendars) to check availability.

Choose Show help in the user menu for links beside headings. Use Back to return.
The [glossary](/help/glossary) explains common terms.

## Reading values

Dates and times use the planning time zone of the run. A snapshot captures the inputs at one point in time.
The app shows whole hours and minutes for durations. Late switches to whole days and hours at one day.
A dash can mean a missing value. Details omit empty fields. Columns can reveal extra fields when the list has values for them.

| Field        | Meaning                                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| ID           | Full record identifier in Details.                                                                                                     |
| Schedule run | The calculation behind a result. The link shows the snapshot time, capacity mode and priority policy. Open it to inspect the settings. |
| Site         | Facility number.                                                                                                                       |
| Work center  | Number of the production area.                                                                                                         |
