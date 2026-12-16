# Pharmacy Intelligence

A Databricks App that shows a pharmacy analytics and workflow experience: prescription economics, PBM profitability, leakage recovery, customer retention, growth opportunities, an action center with tasks and disputes, and an "Under the Hood" view of the reference architecture.

**All data in this app is synthetic and illustrative.** It is bundled in the client code (`client/src/lib/`). It does not connect to any real pharmacy, claims, or patient data. Nothing in the repository contains credentials, tokens, workspace URLs, or personal information.

## How it works

| Layer | What it does |
|---|---|
| React client (`client/`) | All dashboards, charts, and the synthetic dataset |
| Node/Express server (`server/`) | Serves the client and a small `/api/workflow/*` API |
| Lakebase Postgres | Shared workflow store (tasks, disputes, pilot plan, audit trail, notifications), so every viewer sees the same state |

The server creates its own tables (schema `pharmacy_app`) on first start. If no Lakebase database is attached, the app still runs in **local mode** and keeps workflow edits in the browser only.

Built with [Databricks AppKit](https://developers.databricks.com/docs/appkit/v0/) (React, TypeScript, Tailwind).

## Credits

App designed and built by **Kelly Morris** (Databricks). Packaged for deployment by Harish Shenoy (Databricks).

## Prerequisites

- A Databricks workspace with **Databricks Apps** and **Lakebase Postgres (Autoscaling)** enabled. Both run on Databricks-managed serverless compute, so serverless must be allowed in the workspace.
- [Databricks CLI](https://docs.databricks.com/azure/en/dev-tools/cli/install), a recent release with bundle support for `postgres_projects` (tested with v1.17.0)
- Permission to create apps and Lakebase projects in the workspace
- Optional, for local development: Node.js 22.23.4+ (see `.nvmrc`) and pnpm 11

## Deploy (recommended: Databricks Asset Bundle)

The bundle in `databricks.yml` creates a Lakebase project and the app, and wires them together. No secrets are needed. The app connects to Lakebase as its own service principal, which the platform provisions.

```bash
# 1. Authenticate the CLI to your workspace (browser-based OAuth)
databricks auth login --host https://<your-workspace-host> --profile pharmacy

# 2. Deploy the Lakebase project and the app definition
databricks bundle deploy -p pharmacy

# 3. Build and start the app (prints the app URL when done)
databricks bundle run pharmacy_intelligence -p pharmacy
```

The platform runs `pnpm install` and `pnpm run build` during deployment, so you do not need to build locally.

To use different names (for example, to run two copies side by side):

```bash
databricks bundle deploy -p pharmacy --var app_name=pharmacy-intel-dev --var lakebase_project_id=pharmacy-intel-dev
databricks bundle run pharmacy_intelligence -p pharmacy --var app_name=pharmacy-intel-dev --var lakebase_project_id=pharmacy-intel-dev
```

To remove everything the bundle created (app, Lakebase project, and its data):

```bash
databricks bundle destroy -p pharmacy
```

### Sharing the app

After deployment, grant users access in the workspace UI under **Compute > Apps > pharmacy-intelligence > Permissions** (`CAN_USE`). Users sign in with their workspace identity. Their email is used only to label entries in the audit trail.

## Deploy without Lakebase (local mode)

If Lakebase is not available, you can run the app without a database. Workflow edits are kept in each user's browser.

1. Remove the `postgres_projects` block and the app's `resources` block from `databricks.yml`.
2. Remove the `env` block from `app.yaml`.
3. Deploy with the same `bundle deploy` / `bundle run` commands.

## Local development

```bash
pnpm install
cp .env.example .env      # set DATABRICKS_HOST to your workspace
pnpm run dev              # hot-reload dev server
```

Other commands: `pnpm run build`, `pnpm test`, `pnpm run typecheck`, `pnpm run lint`.

Without Lakebase variables in `.env`, the dev server runs in local mode.

## Project structure

```
client/            React frontend
  src/tabs/        One file per app tab
  src/components/  Shared UI and workflow components
  src/lib/         Synthetic data, models, and client-side stores
server/
  server.ts        App entry point (AppKit server + optional Lakebase plugin)
  workflowRoutes.ts  Shared workflow API and table setup
  workflowSchema.ts  Request validation (zod)
app.yaml           Databricks Apps runtime config
databricks.yml     Asset Bundle: Lakebase project + app
```

## Data and security notes

- Synthetic data only. Replace `client/src/lib/data.ts` and related files to point at real data sources.
- The workflow API validates all input with zod, uses parameterized SQL only, and rejects cross-origin writes.
- No credentials are stored in code or config. `.env` is git-ignored.
