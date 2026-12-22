# Planning data

Use an empty PostgreSQL 19 database. Install the workspace dependencies and put
`psql`, `wamn-mrp` and `wamn-sched` on PATH. Set `DATABASE_URL` for this shell.
From the repository root, run

```sh
examples/shared/planning/build-data.sh
```

The script migrates and seeds the database. It reads all racks and balances
from the inventory store. Available, on hold and damaged stock map to
`active`, `inspection` and `defective`. Only sites and racks in use appear in the
export. Steel strip, corner brackets, damped mounting brackets and nylon pads
start with zero stock. They stay here because changing the inventory item
count changes the generated stock.

The planning engine publishes two MRP runs and saves a two-week simulation.
Between runs it firms four proposals and converts two. The three schedules cover
nine weeks from 2026-12-08T11:00:00Z. They use the second published plan
and the America/Chicago time zone.

The script writes `catalog.json`, `operations.json`, `mrp.json` and
`scheduling.json` under `examples/shared/planning/data/`. Each file groups
rows by table name. Rebuild all four together because the engine assigns new
IDs. Use a fresh empty database for each rebuild.
