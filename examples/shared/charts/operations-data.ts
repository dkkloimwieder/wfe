/** Deterministic WAMN Industries operations records. */
export const sensorWarehouses = ['North', 'East', 'West'] as const
export const warehouses = [...sensorWarehouses, 'South'] as const
const sourceWarehouses = ['North', 'East', 'South', 'West'] as const
export type Warehouse = (typeof warehouses)[number]
export const items = ['Bearings', 'Gears', 'Seals'] as const
export const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'] as const
const dayMs = 86_400_000
const october = Date.UTC(2026, 9, 5)
const dateAt = (day: number) => new Date(october + day * dayMs)
export const sum = <T>(rows: readonly T[], value: (row: T) => number) =>
  rows.reduce((total, row) => total + value(row), 0)
const siteName = (warehouse: Warehouse) => warehouse
export const warehouseColorDomain = warehouses

export interface Receipt {
  id: string
  warehouse: Warehouse
  site: string
  item: (typeof items)[number]
  week: (typeof weeks)[number]
  date: Date
  units: number
  planned: number
  previous: number
  dispatched: number
}

const itemTotals = [
  [1650, 1400, 1150],
  [1150, 900, 750],
  [650, 700, 450],
  [450, 350, 400],
] as const
const weekWeights = [21, 26, 24, 29] as const

export const receipts: Receipt[] = sourceWarehouses.flatMap((warehouse, w) =>
  items.flatMap((item, i) => {
    const total = itemTotals[w]![i]!
    let allocated = 0
    return weeks.map((week, k) => {
      const units =
        k === weeks.length - 1
          ? total - allocated
          : Math.floor((total * weekWeights[k]!) / 100)
      allocated += units
      return {
        id: `RCV-${1000 + w * 100 + i * 10 + k}`,
        warehouse,
        site: siteName(warehouse),
        item,
        week,
        date: dateAt(k * 7 + i),
        units,
        planned: Math.round(units * [0.91, 1.12, 0.96, 1.08][w]!),
        previous: Math.round(units * [0.84, 1.18, 0.78, 0.7][w]!),
        dispatched: Math.round(units * [0.78, 0.91, 1.08, 0.86][w]!),
      }
    })
  }),
)

export const receiptTotal = sum(receipts, (row) => row.units)
function receiptSummary(source: Receipt[]) {
  const units = sum(source, (row) => row.units)
  const planned = sum(source, (row) => row.planned)
  const previous = sum(source, (row) => row.previous)
  return {
    source,
    units,
    planned,
    previous,
    variance: units - planned,
    share: units / receiptTotal,
  }
}

export const warehouseReceipts = warehouses.map((warehouse) => {
  const summary = receiptSummary(
    receipts.filter((row) => row.warehouse === warehouse),
  )
  return {
    id: warehouse,
    warehouse,
    site: siteName(warehouse),
    ...summary,
    lowRange: Math.round(summary.planned * 0.8),
    middleRange: Math.round(summary.planned * 0.95),
    highRange: Math.max(Math.round(summary.planned * 1.15), summary.units),
  }
})
export type WarehouseReceipt = (typeof warehouseReceipts)[number]

export const sortedReceipts = [...warehouseReceipts].sort(
  (a, b) => b.units - a.units,
)
let runningShare = 0
export const paretoReceipts = sortedReceipts.map((row) => {
  runningShare += row.units
  return { ...row, cumulativeShare: runningShare / receiptTotal }
})
export type ParetoReceipt = (typeof paretoReceipts)[number]

export const itemReceipts = items.flatMap((item) => {
  const itemTotal = sum(
    receipts.filter((row) => row.item === item),
    (row) => row.units,
  )
  return warehouses.map((warehouse) => {
    const summary = receiptSummary(
      receipts.filter(
        (row) => row.item === item && row.warehouse === warehouse,
      ),
    )
    return {
      id: `${item}-${warehouse}`,
      item,
      warehouse,
      site: siteName(warehouse),
      ...summary,
      itemShare: summary.units / itemTotal,
    }
  })
})
export type ItemReceipt = (typeof itemReceipts)[number]

export const weeklyReceipts = weeks.flatMap((week) =>
  warehouses.map((warehouse) => ({
    id: `${week}-${warehouse}`,
    week,
    warehouse,
    site: siteName(warehouse),
    ...receiptSummary(
      receipts.filter(
        (row) => row.week === week && row.warehouse === warehouse,
      ),
    ),
  })),
)
export type WeeklyReceipt = (typeof weeklyReceipts)[number]

export const receiptComparison = warehouseReceipts.flatMap((row) => [
  { ...row, period: 'September', count: row.previous },
  { ...row, period: 'October', count: row.units },
])

export const stockMovements = weeks.flatMap((week, index) => {
  const source = receipts.filter((row) => row.week === week)
  return [
    {
      id: `${week}-in`,
      label: `W${index + 1} in`,
      change: sum(source, (row) => row.units),
      sourceRecords: source,
    },
    {
      id: `${week}-out`,
      label: `W${index + 1} out`,
      change: -sum(source, (row) => row.dispatched),
      sourceRecords: source,
    },
  ]
})
export const stockChange = sum(stockMovements, (row) => row.change)

export interface PickDay {
  id: string
  date: Date
  warehouse: Warehouse
  site: string
  picks: number
  plan: number
}
export const warehousePicks: PickDay[] = Array.from({ length: 56 }, (_, day) =>
  sourceWarehouses.map((warehouse, w) => {
    const weekday = day % 7
    const plan = Math.round(
      [420, 300, 205, 155][w]! * (weekday >= 5 ? 0.63 : 1),
    )
    const variation = Math.round(
      plan *
        (Math.sin(day * 1.19 + w * 0.8) * 0.13 +
          Math.cos(day * 0.31 + w) * 0.09),
    )
    return {
      id: `PICK-${day + 1}-${w + 1}`,
      date: dateAt(day),
      warehouse,
      site: siteName(warehouse),
      picks: plan + variation,
      plan,
    }
  }),
).flat()

export const dailyPicks = Array.from({ length: 56 }, (_, day) => {
  const source = warehousePicks.filter((row) => +row.date === +dateAt(day))
  const picks = sum(source, (row) => row.picks)
  const plan = sum(source, (row) => row.plan)
  return {
    id: `DAY-${day + 1}`,
    date: dateAt(day),
    day: day + 1,
    picks,
    plan,
    variance: picks - plan,
    source,
  }
})
export type DailyPick = (typeof dailyPicks)[number]
export const pickTarget = Math.round(
  sum(dailyPicks, (row) => row.plan) / dailyPicks.length,
)
export const winLoss = dailyPicks.slice(0, 14).map((row) => ({
  ...row,
  result: row.variance >= 0 ? 1 : -1,
  outcome: row.variance >= 0 ? 'Met plan' : 'Below plan',
}))

export const pickRanges = warehouses.map((warehouse) => {
  const source = warehousePicks.filter((row) => row.warehouse === warehouse)
  return {
    id: warehouse,
    warehouse,
    site: siteName(warehouse),
    source,
    low: Math.min(...source.map((row) => row.picks)),
    high: Math.max(...source.map((row) => row.picks)),
    mean: sum(source, (row) => row.picks) / source.length,
  }
})

let pending = 320
export const dailyBacklog = dailyPicks.map((row, index) => {
  // Balance the opening queue, incoming lines and completed lines exactly.
  const opening = pending
  const arrivals =
    row.picks +
    Math.round(34 * Math.sin(index * 0.6) + 12 * Math.cos(index * 0.2))
  pending += arrivals - row.picks
  return { ...row, opening, arrivals, pending }
})

export interface TemperatureReading {
  id: string
  date: Date
  shift: string
  temperature: number
}
export const temperatureReadings: TemperatureReading[] = Array.from(
  { length: 28 },
  (_, day) =>
    ['00:00', '06:00', '12:00', '18:00'].map((shift, index) => ({
      id: `TEMP-${day + 1}-${index + 1}`,
      date: dateAt(day),
      shift,
      temperature:
        Math.round(
          (18.5 +
            Math.sin(day * 0.35) * 2.2 +
            Math.cos(day * 1.7 + index) * 0.5 +
            [0, 1.7, 4.2, 2.6][index]!) *
            10,
        ) / 10,
    })),
).flat()
export const dailyTemperature = Array.from({ length: 28 }, (_, day) => {
  const source = temperatureReadings.filter((row) => +row.date === +dateAt(day))
  return {
    id: `TEMP-DAY-${day + 1}`,
    date: dateAt(day),
    source,
    low: Math.min(...source.map((row) => row.temperature)),
    high: Math.max(...source.map((row) => row.temperature)),
    mean: sum(source, (row) => row.temperature) / source.length,
  }
})
export type DailyTemperature = (typeof dailyTemperature)[number]
export const intermittentTemperature = dailyTemperature.map((row, index) => ({
  ...row,
  mean: [6, 7, 17, 18, 19].includes(index) ? null : row.mean,
}))

export const fillWeights = Array.from({ length: 30 }, (_, index) => ({
  id: `BATCH-${301 + index}`,
  batch: index + 1,
  date: dateAt(index),
  weight:
    Math.round(
      (500 +
        1.6 * Math.sin(index * 2.6) +
        0.7 * Math.cos(index * 0.9) +
        (index === 17 ? 6.8 : index === 25 ? -7.1 : 0)) *
        10,
    ) / 10,
}))
const controlBaseline = fillWeights.slice(0, 14)
export const controlMean =
  sum(controlBaseline, (row) => row.weight) / controlBaseline.length
const controlDeviation = Math.sqrt(
  sum(controlBaseline, (row) => (row.weight - controlMean) ** 2) /
    (controlBaseline.length - 1),
)
export const controlLow = controlMean - 3 * controlDeviation
export const controlHigh = controlMean + 3 * controlDeviation
export const controlWeights = fillWeights.map((row) => ({
  ...row,
  outside: row.weight < controlLow || row.weight > controlHigh,
}))
export type ControlWeight = (typeof controlWeights)[number]

export const quoteRecords = Array.from({ length: 18 }, (_, day) => {
  const base = 38 + day * 0.18 + Math.sin(day * 0.7) * 1.4
  return ['08:00', '10:00', '12:00', '15:00'].map((time, i) => ({
    id: `QUOTE-${day + 1}-${i + 1}`,
    date: dateAt(day),
    time,
    price: Math.round((base + Math.sin(day * 1.5 + i * 1.7) * 1.1) * 100) / 100,
  }))
}).flat()
export const dailyQuotes = Array.from({ length: 18 }, (_, day) => {
  const source = quoteRecords.filter((row) => +row.date === +dateAt(day))
  const open = source[0]!.price
  const close = source.at(-1)!.price
  return {
    id: `QUOTE-DAY-${day + 1}`,
    date: dateAt(day),
    open,
    close,
    high: Math.max(...source.map((row) => row.price)),
    low: Math.min(...source.map((row) => row.price)),
    direction: close >= open ? 'Price rose' : 'Price fell',
    source,
  }
})
export type DailyQuote = (typeof dailyQuotes)[number]
export const quoteExtent = [
  dateAt(-0.5),
  dateAt(dailyQuotes.length - 0.5),
] as const

export const recoveryTimes = Array.from({ length: 28 }, (_, index) => ({
  id: `RESTART-${520 + index}`,
  date: dateAt(index),
  milliseconds: Math.round(
    12 *
      10 **
        (1.4 + 1.15 * Math.sin(index * 0.48) + 0.38 * Math.cos(index * 1.4)),
  ),
}))

export const orders = Array.from({ length: 100 }, (_, index) => ({
  id: `ORD-${7800 + index}`,
  warehouse: sourceWarehouses[index % sourceWarehouses.length]!,
  received: true,
  released: index < 82,
  picked: index < 64,
  shipped: index < 48,
}))
export const orderStages = [
  { stage: 'Received', source: orders.filter((row) => row.received) },
  { stage: 'Released', source: orders.filter((row) => row.released) },
  { stage: 'Picked', source: orders.filter((row) => row.picked) },
  { stage: 'Shipped', source: orders.filter((row) => row.shipped) },
].map((row, index, all) => ({
  ...row,
  id: row.stage,
  value: row.source.length,
  stepShare:
    row.source.length / (all[index - 1]?.source.length ?? row.source.length),
}))
export type OrderStage = (typeof orderStages)[number]

export const stockItems = Array.from({ length: 100 }, (_, index) => ({
  id: `SKU-${4010 + index}`,
  band:
    index < 12
      ? 'A · High priority'
      : index < 32
        ? 'B · Medium priority'
        : 'C · Low priority',
}))
export const stockClasses = [
  'A · High priority',
  'B · Medium priority',
  'C · Low priority',
].map((band) => {
  const source = stockItems.filter((row) => row.band === band)
  return {
    id: band,
    band,
    className: band.split(' · ')[0]!,
    source,
    value: source.length,
    share: source.length / stockItems.length,
  }
})
export type StockClass = (typeof stockClasses)[number]

// Sensor readings, picking cycles, wind and material flows.
export function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const random = randomGenerator(184)
const round = (value: number) => Math.round(value * 10) / 10
export const readings = sensorWarehouses.flatMap((warehouse, group) =>
  Array.from({ length: 48 }, (_, index) => {
    const temperature = round(17 + group * 3 + (random() + random() - 1) * 12)
    const minutes = round(
      index === 47
        ? 47 + group * 3
        : 12 + group * 4 + (random() + random() + random() - 1.5) * 9,
    )
    const power = round(2 + temperature * 0.31 + random() * 2 + group)
    const load = Math.round(70 + random() * 930)
    return {
      id: `S-${group + 1}${String(index + 1).padStart(2, '0')}`,
      warehouse,
      temperature,
      minutes,
      power,
      load,
      vibration: round(0.15 + load ** 0.65 / 30 + random() * 0.8),
      hour: index % 24,
      day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index % 7]!,
      defects: Math.floor(random() * 6),
    }
  }),
)
export type Reading = (typeof readings)[number]
export const metrics = [
  'Safety',
  'Quality',
  'Picking',
  'Storage',
  'Dispatch',
] as const
export const scores = sensorWarehouses.slice(0, 2).flatMap((warehouse, group) =>
  metrics.map((metric, index) => ({
    id: `${warehouse}-${metric}`,
    warehouse,
    metric,
    score:
      [92, 85, 75, 90, 81][index]! + (group ? [-5, 9, 12, -8, 7][index]! : 0),
  })),
)
export const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
export const directionsData = directions
  .map((direction, index) => ({
    direction,
    count: [26, 40, 55, 31, 19, 13, 23, 35][index]!,
    slow: [15, 19, 27, 16, 8, 5, 12, 18][index]!,
  }))
  .map((row) => ({ ...row, fast: row.count - row.slow }))
export const windBands = ['0–5 m/s', '5–15 m/s'] as const
export const wind = directionsData.flatMap((row) => [
  {
    direction: row.direction,
    band: windBands[0],
    low: 0,
    high: row.slow,
    count: row.slow,
  },
  {
    direction: row.direction,
    band: windBands[1],
    low: row.slow,
    high: row.count,
    count: row.fast,
  },
])
export const hours = Array.from({ length: 24 }, (_, hour) => hour)
export const weekdays = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const
export const hourly = weekdays.flatMap((day, dayIndex) =>
  hours.map((hour) => ({
    id: `${day} ${hour}:00`,
    day,
    hour,
    low: dayIndex,
    high: dayIndex + 1,
    count: Math.round(
      3 +
        (dayIndex < 5 ? 22 : 7) *
          Math.max(0, Math.sin(((hour - 5) * Math.PI) / 16)) +
        random() * 5,
    ),
  })),
)
export const cycle = hours.map((hour) => ({
  hour,
  temperature: round(20 + 4 * Math.sin(((hour - 6) * Math.PI) / 12)),
  picks: Math.round(
    15 + 12 * Math.max(0, Math.sin(((hour - 5) * Math.PI) / 16)),
  ),
}))
export const shiftRows = cycle.map(({ hour, temperature, picks }) => ({
  hour,
  temperature,
  picks,
  power: round(
    3 +
      temperature * 0.21 +
      picks * 0.07 +
      1.3 * Math.sin((hour * Math.PI) / 12),
  ),
}))
export const flowNodes = [
  { id: 'Forge', label: 'Forge' },
  { id: 'Alloy', label: 'Alloy' },
  ...sensorWarehouses.map((id) => ({ id, label: id })),
  { id: 'OEM', label: 'OEM' },
  { id: 'Repair', label: 'Repair' },
]
export const materialLinks = [
  ['Forge', 'North', 70],
  ['Forge', 'East', 40],
  ['Alloy', 'East', 30],
  ['Alloy', 'West', 60],
  ['North', 'OEM', 50],
  ['North', 'Repair', 20],
  ['East', 'OEM', 45],
  ['East', 'Repair', 25],
  ['West', 'OEM', 30],
  ['West', 'Repair', 30],
].map(([source, target, quantity], index) => ({
  id: `PO-${410 + index}`,
  source: String(source),
  target: String(target),
  quantity: Number(quantity),
}))
export const traceNodes = [
  'Lot 17',
  'Heat A',
  'Heat B',
  'Lot 23',
  'Dispatch',
].map((id) => ({ id, label: id }))
export const traceLinks = [
  ['Lot 17', 'Heat A', 60],
  ['Lot 17', 'Heat B', 40],
  ['Heat A', 'Lot 23', 60],
  ['Heat B', 'Lot 23', 40],
  ['Lot 23', 'Dispatch', 100],
].map(([source, target, quantity], index) => ({
  id: `TX-${702 + index}`,
  source: String(source),
  target: String(target),
  quantity: Number(quantity),
}))
export type FlowLink = (typeof traceLinks)[number]

// Small, fictitious GeoJSON regions and a warehouse floor plan in metres.
type Properties = {
  id: string
  name: string
  kind: 'region' | 'site' | 'route' | 'rack' | 'zone' | 'hold' | 'move'
  value: number
  detail: string
}
type Geometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'Point'; coordinates: number[] }
  | { type: 'LineString'; coordinates: number[][] }
export type MapFeature = {
  type: 'Feature'
  properties: Properties
  geometry: Geometry
}
function feature(properties: Properties, geometry: Geometry): MapFeature {
  return { type: 'Feature', properties, geometry }
}
function polygon(
  id: string,
  name: string,
  kind: Properties['kind'],
  value: number,
  detail: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  return feature(
    { id, name, kind, value, detail },
    {
      type: 'Polygon',
      coordinates: [
        [
          [x, y],
          [x, y + height],
          [x + width, y + height],
          [x + width, y],
          [x, y],
        ],
      ],
    },
  )
}
function point(
  id: string,
  name: string,
  kind: Properties['kind'],
  value: number,
  detail: string,
  coordinates: number[],
) {
  return feature(
    { id, name, kind, value, detail },
    { type: 'Point', coordinates },
  )
}
function route(
  id: string,
  name: string,
  kind: 'route' | 'move',
  value: number,
  detail: string,
  coordinates: number[][],
) {
  return feature(
    { id, name, kind, value, detail },
    { type: 'LineString', coordinates },
  )
}
export function readMapRegions(source: string) {
  return JSON.parse(source) as {
    type: 'FeatureCollection'
    features: MapFeature[]
  }
}
export const sites = [
  point('N-01', 'North', 'site', 1200, 'Receipts R-101 to R-108', [-83.5, 44]),
  point('E-01', 'East', 'site', 900, 'Receipts R-109 to R-114', [-78.5, 43]),
  point('W-01', 'West', 'site', 600, 'Receipts R-115 to R-119', [-88.5, 43]),
  point('S-01', 'South', 'site', 300, 'Receipts R-120 to R-122', [-83, 38]),
]
export const routes = [
  route('TR-01', 'West to North', 'route', 240, 'Truck W-14; shipment SH-501', [
    [-88.5, 43],
    [-86, 44],
    [-83.5, 44],
  ]),
  route('TR-02', 'North to East', 'route', 180, 'Truck N-09; shipment SH-502', [
    [-83.5, 44],
    [-81, 43.6],
    [-78.5, 43],
  ]),
  route('TR-03', 'East to South', 'route', 100, 'Truck E-06; shipment SH-503', [
    [-78.5, 43],
    [-79.5, 38.6],
    [-83, 38],
  ]),
]
// The plan is 100 by 39 metres. Two banks of long racks share a cross aisle.
export const zones = [
  polygon('Z1', 'Receiving docks', 'zone', 0, 'Inbound staging', 0, 0, 12, 39),
  polygon('Z2', 'Packing docks', 'zone', 0, 'Outbound staging', 88, 0, 12, 39),
  polygon('Z3', 'Storage', 'zone', 0, 'Racks and aisles', 12, 0, 76, 39),
]
const rackRows = 6
export const racks = Array.from({ length: 12 }, (_, index) => {
  const capacity = 100
  const occupied = [72, 91, 45, 64, 81, 31, 56, 98, 24, 75, 42, 67][index]!
  const id = `A${String(index + 1).padStart(2, '0')}`
  return polygon(
    id,
    id,
    'rack',
    (occupied * 100) / capacity,
    `${occupied} of ${capacity} pallet positions occupied`,
    16 + Math.floor(index / rackRows) * 38,
    3 + (index % rackRows) * 6,
    30,
    3,
  )
})
export const holds = [
  point(
    'H-18',
    'Hold H-18',
    'hold',
    12,
    'Rack A06; lot LT-018; awaiting quality release',
    [44, 34.5],
  ),
  point(
    'H-27',
    'Hold H-27',
    'hold',
    8,
    'Rack A09; lot LT-027; quantity discrepancy',
    [82, 16.5],
  ),
]
export const moves = [
  route('MV-51', 'Move MV-51', 'move', 10, 'Lot LT-045; forklift FL-02', [
    [6, 7.5],
    [50, 7.5],
    [50, 25.5],
    [94, 25.5],
  ]),
]
export const floorGeometry = {
  type: 'FeatureCollection' as const,
  features: zones,
}

// Large histories are generated on demand.
export const sensorRecordCount = 200_000
const minute = 60_000
const startTime = Date.UTC(2026, 0, 1)
export const sensorTimeExtent = {
  x: [
    new Date(startTime),
    new Date(startTime + (sensorRecordCount - 1) * minute),
  ] as const,
}

export type SensorRow = {
  time: Date
  North: number | null
  East: number | null
  West: number | null
}
export type PowerRow = {
  id: number
  machine: string
  temperature: number
  power: number
}
export function sensorRows() {
  const random = randomGenerator(47)
  const reading = (
    index: number,
    baseline: number,
    dailyRange: number,
    phase: number,
  ) =>
    Math.round(
      (baseline +
        dailyRange *
          Math.sin(((index % 1440) / 1440) * 2 * Math.PI - Math.PI / 2) +
        3.5 * Math.sin((index / sensorRecordCount) * Math.PI * 1.4 + phase) +
        (random() - 0.5) * 1.2) *
        10,
    ) / 10
  return Array.from({ length: sensorRecordCount }, (_, index): SensorRow => ({
    time: new Date(startTime + index * minute),
    North: index % 20_000 < 150 ? null : reading(index, 13, 1.8, -Math.PI / 3),
    East: reading(index, 21, 3.2, -Math.PI / 4),
    West: reading(index, 29, 2.1, -Math.PI / 2),
  }))
}

export function powerRows(size: number, seed: number) {
  const random = randomGenerator(seed)
  return Array.from({ length: size }, (_, id): PowerRow => {
    const temperature =
      25 + 7 * Math.sin(random() * 2 * Math.PI) + (random() - 0.5) * 5
    const power =
      1.8 +
      0.45 * Math.max(0, temperature - 18) +
      (random() + random()) * 1.5 +
      (id % 5 === 0 ? 1.5 : 0)
    return {
      id,
      machine: `Cooling C-${String((id % 12) + 1).padStart(2, '0')}`,
      temperature: Math.round(temperature * 100) / 100,
      power: Math.round(power * 100) / 100,
    }
  })
}

export type LiveRow = { time: Date; temperature: number }

export function liveSensorReader() {
  const random = randomGenerator(271)
  return (time: number): LiveRow => ({
    time: new Date(time),
    temperature:
      Math.round(
        (21 + Math.sin(time / 15_000) + (random() - 0.5) * 0.6) * 100,
      ) / 100,
  })
}
