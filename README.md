# MFAPIs React Console

A local operator dashboard for the [MFAPIs credit-card ETL](https://github.com/UtkarshSahu9906/MFAPIs-Credit-Card-ETL). Search the historical 52-card sample, filter by issuer, inspect fees and source evidence, and launch a sample or live ETL run. The snapshot is copied from the upstream samples/replay/cards.json. Missing fees display as unknown.

## Quick start

Install Node.js 22+, then run these commands in this repository:

```sh
npm install
npm start
```

Open the localhost URL printed by Vite. The bundled catalog works immediately.

## Enable the run buttons

Clone the upstream ETL beside this repository. Follow its README to create its Python 3.11+ virtual environment and install requirements. Restart this console. For a different checkout or interpreter, set MFAPIS_ETL_DIR and MFAPIS_PYTHON to absolute paths before starting.

**Run sample** uses a dedicated SQLite database under .console. Run twice to demonstrate incremental processing. Inspect Run results for per-product outcomes. The ETL may flag stale observations.

**Run live refresh** uses the PostgreSQL database specified by DATABASE_URL in the server environment. Export that variable before starting the console. Each refresh fetches issuer documents and updates the configured database. Database credentials stay on the server.

Run exports are retained under .console/sample or .console/live. The UI shows the most recent run in the current server session. On restart it opens the bundled historical snapshot. Keep this single-operator development server on loopback.

## Build a read-only demo

```sh
npm run build
npm run preview
```

The production build includes the snapshot viewer. Running ETL operations requires the local server started by npm start.
