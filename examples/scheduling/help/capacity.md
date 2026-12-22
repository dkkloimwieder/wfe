## Load chart

Use [Load](/load) to find days when planned work exceeds available hours.
Each colored cell compares bookings with working time for one resource or group on one local day.
Read across for dates and down for codes. The app adds the saved load and capacity for each code and day.

The chart lists only resources and groups with booked time. Scroll down to see more rows.
Choose Chart or Table under Load view. Inspect a cell for the daily figures.

| Field          | Meaning                                                    |
| -------------- | ---------------------------------------------------------- |
| Resource       | [Individual or group code](/help/capacity#load-table)      |
| Day            | [Local date](/help/capacity#load-table)                    |
| Load hours     | [Booked time](/help/capacity#load-table)                   |
| Capacity hours | [Available time](/help/capacity#load-table)                |
| Utilization    | [Percentage of capacity in use](/help/capacity#load-table) |

| Legend           | Meaning                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Percentage bands | Share of available hours in use.                                                                      |
| Over 100%        | Work exceeds capacity.                                                                                |
| No capacity      | The result records zero working time.                                                                 |
| No data          | The engine skips periods without booked load. An empty cell does not tell you whether a shift exists. |

## Resource load

Use Load on a resource record to compare its own bookings with working time.
Each bar and mark comes from one [daily result](/help/capacity#load-table) for this resource.
A group booking does not count as an individual booking here.

| Legend   | Meaning                                                                           |
| -------- | --------------------------------------------------------------------------------- |
| Load     | Bar height shows booked hours.                                                    |
| Capacity | Mark for available hours on the same day. A bar above this mark signals overload. |
| No data  | No saved entry for this day.                                                      |

Read Hours up the vertical scale and dates across the chart. Inspect a day for these values.

| Field          | Meaning                                                    |
| -------------- | ---------------------------------------------------------- |
| Resource       | [Individual or group code](/help/capacity#load-table)      |
| Day            | [Local date](/help/capacity#load-table)                    |
| Load hours     | [Booked time](/help/capacity#load-table)                   |
| Capacity hours | [Available time](/help/capacity#load-table)                |
| Utilization    | [Percentage of capacity in use](/help/capacity#load-table) |

## Load table

Choose Table for exact daily comparisons. Each row totals the run’s load entries for one assignment and local day.
Use the resource tab to limit the rows to that resource.

| Field          | Meaning                                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resource       | Individual or group code. The resource tab omits this column.                                                                                         |
| Day            | Local date at the start of the load period.                                                                                                           |
| Load hours     | Time that bookings occupy within the period, including preparation and production.                                                                    |
| Capacity hours | Open shift time within the period. For groups the engine adds member hours. Efficiency changes production duration and leaves shift length unchanged. |
| Utilization    | Booked hours divided by available hours as a percentage. No capacity replaces the percentage when available time equals zero.                         |
