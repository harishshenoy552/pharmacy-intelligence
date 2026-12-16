import { createApp, lakebase, server } from '@databricks/appkit';
import { initWorkflowSchema, registerWorkflowRoutes, type Db } from './workflowRoutes';

// Lakebase is attached as the app's `postgres` resource. Without it, the workflow
// routes report "local" mode and the browser keeps data on the device only.
const hasDatabase = Boolean(process.env.LAKEBASE_ENDPOINT && process.env.PGHOST);

if (hasDatabase) {
  createApp({
    plugins: [server(), lakebase()],
    onPluginsReady(appkit) {
      const raw: Db = { query: (text, params) => appkit.lakebase.query(text, params) };
      // Create the tables on first use; retry later if the database is still waking up.
      let ready: Promise<void> | null = null;
      const ensureReady = () =>
        (ready ??= initWorkflowSchema(raw).catch((err: unknown) => {
          ready = null;
          throw err;
        }));
      ensureReady().catch((err: unknown) =>
        console.error('[workflow] schema setup deferred:', err instanceof Error ? err.message : 'unknown error'),
      );
      const db: Db = {
        query: async (text, params) => {
          await ensureReady();
          return raw.query(text, params);
        },
      };
      appkit.server.extend((app) => registerWorkflowRoutes(app, db));
    },
  }).catch(console.error);
} else {
  createApp({
    plugins: [server()],
    onPluginsReady(appkit) {
      appkit.server.extend((app) => registerWorkflowRoutes(app, null));
    },
  }).catch(console.error);
}
