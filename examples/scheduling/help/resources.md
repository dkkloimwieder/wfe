## Resources

Use [Resources](/resources) to check who or what can take work. Each row combines one resource with its group memberships and calendar.

| Field          | Meaning                                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Code           | Resource code. Open it for bookings, load and shifts.                                                                                           |
| Name           | Description of the individual resource.                                                                                                         |
| Type           | Category of resource, such as equipment.                                                                                                        |
| Group          | Codes of all groups that include this member.                                                                                                   |
| Work center    | [Production area](/help/overview#reading-values). The app uses the equipment’s center if the resource has none.                                 |
| Shift calendar | [Working hours](/help/resources#shift-calendars) for this resource.                                                                             |
| Efficiency     | Multiplier for hourly production. A factor above one shortens rate-based [production time](/help/schedule#dispatch-list). Setup stays the same. |
| Active         | Whether the scheduler can select this member from a group. It excludes inactive members.                                                        |
| Site           | [Facility number](/help/overview#reading-values)                                                                                                |
| Equipment      | Machine number.                                                                                                                                 |

## Resource

Use Resource to check which calendar and speed apply to the work on the other tabs.
The record shows one [resource entry](/help/resources#resources).

| Field          | Meaning                                                         |
| -------------- | --------------------------------------------------------------- |
| ID             | [Full record identifier](/help/overview#reading-values)         |
| Code           | [Resource code](/help/resources#resources)                      |
| Name           | [Resource name](/help/resources#resources)                      |
| Type           | [Resource category](/help/resources#resources)                  |
| Group          | [Groups that include this member](/help/resources#resources)    |
| Work center    | [Production area](/help/resources#resources)                    |
| Shift calendar | [Working hours](/help/resources#resources)                      |
| Efficiency     | [Production rate multiplier](/help/resources#resources)         |
| Active         | [Current availability for selection](/help/resources#resources) |
| Site           | [Facility number](/help/resources#resources)                    |
| Equipment      | [Machine number](/help/resources#resources)                     |
| Schedule run   | [Calculation behind this result](/help/overview#reading-values) |

## Resource groups

Use [Resource groups](/resource-groups) to check which pools of resources can take work. Each row describes one group and counts its memberships.

| Field       | Meaning                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Code        | Group code on schedules and load charts.                                                        |
| Name        | Group description.                                                                              |
| Work center | [Production area number](/help/overview#reading-values)                                         |
| Resources   | Number of memberships. Check each member’s active status and shifts before estimating capacity. |
| Site        | [Facility number](/help/overview#reading-values)                                                |

## Shift calendars

Open [Shift calendars](/shift-calendars) to check the sources of working time. Each row describes one calendar that resources can share.

| Field  | Meaning                                          |
| ------ | ------------------------------------------------ |
| Code   | Calendar code. Open it for hours and exceptions. |
| Name   | Description of the working pattern.              |
| Active | Whether the calendar is active.                  |

## Shift calendar

Check Shift calendar before comparing standard hours and dated changes. The record draws on one [calendar entry](/help/resources#shift-calendars).

| Field        | Meaning                                                         |
| ------------ | --------------------------------------------------------------- |
| ID           | [Full record identifier](/help/overview#reading-values)         |
| Code         | [Calendar code](/help/resources#shift-calendars)                |
| Name         | [Working pattern](/help/resources#shift-calendars)              |
| Active       | [Current state](/help/resources#shift-calendars)                |
| Schedule run | [Calculation behind this result](/help/overview#reading-values) |

## Hours

Use Hours to see the recurring week before exceptions. Each row shows one working interval from the calendar.

| Field   | Meaning                                                              |
| ------- | -------------------------------------------------------------------- |
| Weekday | Day the shift begins.                                                |
| Start   | Local opening time.                                                  |
| End     | Local closing time. A time at or before Start falls on the next day. |

## Shift exceptions

Use Exceptions on a shift calendar to explain a change from normal hours. Each row shows one dated calendar change.

| Field        | Meaning                                            |
| ------------ | -------------------------------------------------- |
| Start        | Beginning of the change in the planning time zone. |
| End          | Time the change ends in that zone.                 |
| Availability | Whether the change adds or removes hours.          |
| Reason       | Explanation for the change.                        |

| Availability | Meaning                                                |
| ------------ | ------------------------------------------------------ |
| Available    | Extra working time.                                    |
| Closed       | Downtime. A closure takes precedence over extra hours. |

## Calendar

Use Calendar or the Shifts tab on a resource to see when work can take place.
Each event combines the [weekly hours](/help/resources#hours) with [dated changes](/help/resources#shift-exceptions) in the planning time zone.

| Event        | Meaning                                                             |
| ------------ | ------------------------------------------------------------------- |
| Working time | Regular shift.                                                      |
| Overtime     | Extra availability.                                                 |
| Closed       | Explicit downtime. A gap outside shifts also means no working time. |

The event label includes the reason for a change when available. Whole days of closure appear as all-day events.

Use the date controls to move between periods. Month, Week, Day and Agenda show the same calendar at different scales.
