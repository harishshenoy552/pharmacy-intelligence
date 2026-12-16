// Shared workflow store (Action Center tasks, disputes, pilot plan, audit trail, notifications)
// backed by Lakebase. Every viewer of the app reads and writes the same rows.
import type { Application, Request, Response, NextFunction } from "express";
import type { z } from "zod";
import { disputeBody, pilotBody, readBody, resetBody, taskBody, type EntityBody } from "./workflowSchema";

type Row = Record<string, unknown>;
export type Db = { query: (text: string, params?: unknown[]) => Promise<{ rows: Row[] }> };

// Fixed upsert statements per entity table; table names are never taken from input.
const UPSERT_SQL = {
  tasks: `INSERT INTO pharmacy_app.tasks (id, data, updated_at) VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
  disputes: `INSERT INTO pharmacy_app.disputes (id, data, updated_at) VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
} as const;

export async function initWorkflowSchema(db: Db) {
  const {
    rows: [first],
  } = await db.query(
    `SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'pharmacy_app')
       THEN has_schema_privilege('pharmacy_app', 'CREATE') ELSE true END AS can_ddl`,
  );
  if (!first || first.can_ddl !== true) return;
  await db.query(`CREATE SCHEMA IF NOT EXISTS pharmacy_app`);
  await db.query(`CREATE TABLE IF NOT EXISTS pharmacy_app.tasks (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await db.query(`CREATE TABLE IF NOT EXISTS pharmacy_app.disputes (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await db.query(`CREATE TABLE IF NOT EXISTS pharmacy_app.pilot_plan (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await db.query(
    `CREATE TABLE IF NOT EXISTS pharmacy_app.audit_events (
       id BIGSERIAL PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
       actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
  );
  await db.query(
    `CREATE TABLE IF NOT EXISTS pharmacy_app.notifications (
       id BIGSERIAL PRIMARY KEY, role TEXT NOT NULL, message TEXT NOT NULL, entity_type TEXT NOT NULL,
       entity_id TEXT NOT NULL, actor TEXT NOT NULL, read BOOLEAN NOT NULL DEFAULT FALSE,
       at TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
  );
  await db.query(`CREATE TABLE IF NOT EXISTS pharmacy_app.app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
}

// Signed-in user as forwarded by the Databricks Apps proxy; used only to label audit entries.
function actorOf(req: Request): string {
  const who = req.header("x-forwarded-email") ?? req.header("x-forwarded-preferred-username");
  return (who && who.trim().slice(0, 120)) || "Preview user";
}

const hostnameOf = (hostHeader: string) => hostHeader.split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();

// Reject cross-site writes: a present Origin must match the app's own host.
function sameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.header("origin");
  if (!origin) return next();
  let originHost = "";
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const host = hostnameOf(req.header("x-forwarded-host") ?? req.header("host") ?? "");
  if (!host || originHost !== host) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

function fail(res: Response, where: string, err: unknown) {
  console.error(`[workflow] ${where} failed:`, err instanceof Error ? err.message : "unknown error");
  res.status(500).json({ error: "Storage error" });
}

export function registerWorkflowRoutes(app: Application, db: Db | null) {
  app.get("/api/workflow/status", async (_req, res) => {
    if (!db) {
      res.json({ mode: "local", reason: "No database is configured for this app." });
      return;
    }
    try {
      await db.query("SELECT 1");
      res.json({ mode: "shared" });
    } catch (err) {
      console.error("[workflow] status check failed:", err instanceof Error ? err.message : "unknown error");
      res.json({ mode: "local", reason: "The shared database is not reachable right now." });
    }
  });

  if (!db) return;
  const store = db;

  app.get("/api/workflow/state", async (_req, res) => {
    try {
      const [tasks, disputes, pilot, audit, notes, meta] = await Promise.all([
        store.query(`SELECT data FROM pharmacy_app.tasks ORDER BY updated_at DESC`),
        store.query(`SELECT data FROM pharmacy_app.disputes ORDER BY id`),
        store.query(`SELECT data FROM pharmacy_app.pilot_plan WHERE id = 'pilot'`),
        store.query(
          `SELECT id, entity_type, entity_id, actor, action, detail, at FROM pharmacy_app.audit_events ORDER BY at DESC, id DESC LIMIT 500`,
        ),
        store.query(
          `SELECT id, role, message, entity_type, entity_id, actor, read, at FROM pharmacy_app.notifications ORDER BY at DESC, id DESC LIMIT 200`,
        ),
        store.query(`SELECT value FROM pharmacy_app.app_meta WHERE key = 'seeded'`),
      ]);
      res.json({
        seeded: meta.rows.length > 0,
        tasks: tasks.rows.map((r) => r.data),
        disputes: disputes.rows.map((r) => r.data),
        pilot: pilot.rows[0]?.data ?? null,
        audit: audit.rows,
        notifications: notes.rows,
      });
    } catch (err) {
      fail(res, "read state", err);
    }
  });

  const upsert =
    (table: "tasks" | "disputes", entity: "task" | "dispute", body: z.ZodType<EntityBody>) =>
    async (req: Request, res: Response) => {
      const parsed = body.safeParse(req.body);
      const routeId = req.params.id;
      if (!parsed.success || typeof routeId !== "string" || parsed.data.data.id !== routeId) {
        res.status(400).json({ error: "Invalid input" });
        return;
      }
      const actor = actorOf(req);
      try {
        await store.query(
          UPSERT_SQL[table],
          [routeId, JSON.stringify(parsed.data.data)],
        );
        await store.query(
          `INSERT INTO pharmacy_app.audit_events (entity_type, entity_id, actor, action, detail) VALUES ($1, $2, $3, $4, $5)`,
          [entity, routeId, actor, parsed.data.audit.action, parsed.data.audit.detail],
        );
        for (const n of parsed.data.notify ?? []) {
          await store.query(
            `INSERT INTO pharmacy_app.notifications (role, message, entity_type, entity_id, actor) VALUES ($1, $2, $3, $4, $5)`,
            [n.role, n.message, entity, routeId, actor],
          );
        }
        res.json({ ok: true, actor });
      } catch (err) {
        fail(res, entity === "task" ? "save task" : "save dispute", err);
      }
    };

  app.put("/api/workflow/tasks/:id", sameOrigin, upsert("tasks", "task", taskBody));
  app.put("/api/workflow/disputes/:id", sameOrigin, upsert("disputes", "dispute", disputeBody));

  app.put("/api/workflow/pilot", sameOrigin, async (req, res) => {
    const parsed = pilotBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }
    const actor = actorOf(req);
    try {
      await store.query(
        `INSERT INTO pharmacy_app.pilot_plan (id, data, updated_at) VALUES ('pilot', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [JSON.stringify(parsed.data.data)],
      );
      await store.query(
        `INSERT INTO pharmacy_app.audit_events (entity_type, entity_id, actor, action, detail) VALUES ('pilot', 'pilot', $1, $2, $3)`,
        [actor, parsed.data.audit.action, parsed.data.audit.detail],
      );
      res.json({ ok: true, actor });
    } catch (err) {
      fail(res, "save pilot", err);
    }
  });

  app.post("/api/workflow/notifications/read", sameOrigin, async (req, res) => {
    const parsed = readBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }
    try {
      if (parsed.data.ids.length > 0) {
        await store.query(`UPDATE pharmacy_app.notifications SET read = TRUE WHERE id = ANY($1::bigint[])`, [parsed.data.ids]);
      }
      res.json({ ok: true });
    } catch (err) {
      fail(res, "mark notifications read", err);
    }
  });

  app.post("/api/workflow/reset", sameOrigin, async (req, res) => {
    const parsed = resetBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }
    const actor = actorOf(req);
    try {
      await store.query(`DELETE FROM pharmacy_app.tasks`);
      await store.query(`DELETE FROM pharmacy_app.disputes`);
      await store.query(`DELETE FROM pharmacy_app.audit_events`);
      await store.query(`DELETE FROM pharmacy_app.notifications`);
      await store.query(
        `INSERT INTO pharmacy_app.tasks (id, data) SELECT e->>'id', e FROM jsonb_array_elements($1::jsonb) AS e`,
        [JSON.stringify(parsed.data.tasks)],
      );
      await store.query(
        `INSERT INTO pharmacy_app.disputes (id, data) SELECT e->>'id', e FROM jsonb_array_elements($1::jsonb) AS e`,
        [JSON.stringify(parsed.data.disputes)],
      );
      await store.query(
        `INSERT INTO pharmacy_app.pilot_plan (id, data, updated_at) VALUES ('pilot', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [JSON.stringify(parsed.data.pilot)],
      );
      await store.query(
        `INSERT INTO pharmacy_app.audit_events (entity_type, entity_id, actor, action, detail) VALUES ('demo', 'all', $1, 'Reset demo', 'Restored the synthetic sample tasks, disputes and pilot plan')`,
        [actor],
      );
      await store.query(
        `INSERT INTO pharmacy_app.app_meta (key, value) VALUES ('seeded', NOW()::text) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      );
      res.json({ ok: true });
    } catch (err) {
      fail(res, "reset demo", err);
    }
  });
}
