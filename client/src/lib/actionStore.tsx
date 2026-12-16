// Shared workflow store: Action Center tasks, disputes, pilot plan, audit trail and notifications.
// Shared mode reads and writes the app's Lakebase database, so every viewer sees the same records.
// Local mode (database unavailable) keeps everything in this browser and says so in the UI.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isWon } from "./disputes";
import { seedDisputes, seedPilot, seedTasks } from "./workflowSeed";
import { clearUploadedSlice } from "./uploadSlice";
import {
  ROLES,
  type AuditEvent,
  type Dispute,
  type Notification,
  type PilotPlan,
  type Role,
  type Task,
  type TaskStatus,
  type WorkflowSnapshot,
} from "./workflowTypes";

export type { Task as ActionItem, TaskStatus as ActionStatus } from "./workflowTypes";

export type StorageMode = "loading" | "shared" | "local";
export type NotifyInput = { role: Role; message: string };
type AuditInput = { action: string; detail: string };

const LOCAL_KEY = "pi.workflow.v2";
const ROLE_KEY = "pi.viewRole";
const LOCAL_ACTOR = "You (this browser)";
const POLL_MS = 10_000;

const SOURCE_ROLE: Record<string, Role> = {
  "PBM Profitability": "Contracting",
  "Revenue Leakage": "Finance",
  "Customer Retention": "Store Managers",
  "Growth Opportunities": "Store Managers",
  "Prescription Economics": "Pharmacy Ops",
};
export const defaultRoleFor = (source: string): Role => SOURCE_ROLE[source] ?? "Pharmacy Ops";

const isRole = (v: string | null): v is Role => v !== null && (ROLES as readonly string[]).includes(v);
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

function seedSnapshot(): WorkflowSnapshot {
  return {
    tasks: seedTasks(),
    disputes: seedDisputes(),
    pilot: seedPilot(),
    audit: [
      {
        id: "local-0",
        entity_type: "demo",
        entity_id: "all",
        actor: LOCAL_ACTOR,
        action: "Reset demo",
        detail: "Restored the synthetic sample tasks, disputes and pilot plan",
        at: new Date().toISOString(),
      },
    ],
    notifications: [],
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
// Records come from this app's own server or this browser's storage; check the outer shape before use.
function isSnapshotLike(x: unknown): x is Omit<WorkflowSnapshot, "pilot"> & { pilot: PilotPlan | null } {
  return isObj(x) && Array.isArray(x.tasks) && Array.isArray(x.disputes) && Array.isArray(x.audit) && Array.isArray(x.notifications);
}
function isStateResponse(x: unknown): x is StateResponse {
  return isObj(x) && typeof x.seeded === "boolean" && isSnapshotLike(x);
}
function isStatusResponse(x: unknown): x is { mode: "shared" | "local"; reason?: string } {
  return isObj(x) && (x.mode === "shared" || x.mode === "local");
}

function loadLocal(): WorkflowSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isSnapshotLike(parsed)) return { ...parsed, pilot: parsed.pilot ?? seedPilot() };
    }
  } catch {
    /* unreadable local copy: fall back to the sample data */
  }
  return seedSnapshot();
}

function saveLocal(s: WorkflowSnapshot) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}

async function api(method: "GET" | "PUT" | "POST", path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  const data: unknown = await res.json();
  return data;
}

async function getState(): Promise<StateResponse> {
  const s = await api("GET", "/api/workflow/state");
  if (!isStateResponse(s)) throw new Error("Unexpected state response");
  return s;
}

type StateResponse = Omit<WorkflowSnapshot, "pilot"> & { seeded: boolean; pilot: PilotPlan | null };

function describeTaskChange(before: Task, after: Task) {
  const parts: string[] = [];
  if (before.status !== after.status) parts.push(`status ${before.status} → ${after.status}`);
  if (before.owner !== after.owner) parts.push(`owner ${before.owner} → ${after.owner}`);
  if (before.role !== after.role) parts.push(`team ${before.role} → ${after.role}`);
  if (before.dueDate !== after.dueDate) parts.push(`due ${before.dueDate ?? "none"} → ${after.dueDate ?? "none"}`);
  if (before.actualResult !== after.actualResult) parts.push(`actual result ${after.actualResult ?? "cleared"}`);
  return parts.join("; ") || "No field changes";
}

export type AddTaskInput = {
  title: string;
  source: string;
  expectedValue: number;
  owner?: string;
  role?: Role;
  status?: TaskStatus;
  dueDate?: string | null;
  disputeId?: string | null;
};

type Ctx = {
  mode: StorageMode;
  modeReason: string | null;
  items: Task[];
  disputes: Dispute[];
  pilot: PilotPlan;
  audit: AuditEvent[];
  notifications: Notification[];
  viewRole: Role;
  setViewRole: (r: Role) => void;
  addItem: (input: AddTaskInput) => string;
  update: (id: string, patch: Partial<Task>) => void;
  saveDispute: (d: Dispute, audit: AuditInput, notify?: NotifyInput[]) => void;
  savePilot: (p: PilotPlan, audit: AuditInput) => void;
  markRead: (ids: (number | string)[]) => void;
  reset: () => Promise<void>;
};

const ActionContext = createContext<Ctx | null>(null);

export function ActionProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<StorageMode>("loading");
  const [modeReason, setModeReason] = useState<string | null>(null);
  const [snap, setSnap] = useState<WorkflowSnapshot>(() => seedSnapshot());
  const [viewRole, setViewRoleState] = useState<Role>(() => {
    const saved = typeof localStorage === "undefined" ? null : localStorage.getItem(ROLE_KEY);
    return isRole(saved) ? saved : "Finance";
  });
  const modeRef = useRef<StorageMode>("loading");
  const snapRef = useRef(snap);
  const writeSeq = useRef(0);

  const commit = useCallback((next: WorkflowSnapshot) => {
    snapRef.current = next;
    setSnap(next);
    if (modeRef.current === "local") saveLocal(next);
  }, []);

  const goLocal = useCallback(
    (reason: string) => {
      modeRef.current = "local";
      setMode("local");
      setModeReason(reason);
      saveLocal(snapRef.current);
    },
    [],
  );

  const refresh = useCallback(async () => {
    if (modeRef.current !== "shared") return;
    const seqAtStart = writeSeq.current;
    try {
      const s = await getState();
      if (seqAtStart !== writeSeq.current) return; // a newer local edit is in flight
      commit({ tasks: s.tasks, disputes: s.disputes, pilot: s.pilot ?? seedPilot(), audit: s.audit, notifications: s.notifications });
    } catch {
      /* transient read failure: keep showing the last good copy and retry on the next poll */
    }
  }, [commit]);

  // Decide storage mode once, seed the shared store on first use, then poll for other viewers' changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const status = await api("GET", "/api/workflow/status");
        if (!isStatusResponse(status) || status.mode !== "shared") throw new Error("Shared database unavailable");
        let s = await getState();
        if (!s.seeded) {
          const seed = seedSnapshot();
          await api("POST", "/api/workflow/reset", { tasks: seed.tasks, disputes: seed.disputes, pilot: seed.pilot });
          s = await getState();
        }
        if (cancelled) return;
        modeRef.current = "shared";
        setMode("shared");
        setModeReason(null);
        commit({ tasks: s.tasks, disputes: s.disputes, pilot: s.pilot ?? seedPilot(), audit: s.audit, notifications: s.notifications });
      } catch {
        if (cancelled) return;
        modeRef.current = "local";
        setMode("local");
        setModeReason("The shared database isn't reachable, so changes are saved in this browser only.");
        commit(loadLocal());
        saveLocal(snapRef.current);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [commit]);

  useEffect(() => {
    if (mode !== "shared") return;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [mode, refresh]);

  /** Apply a change locally, then persist it (shared mode) or record a local audit entry (local mode). */
  const write = useCallback(
    (
      apply: (s: WorkflowSnapshot) => WorkflowSnapshot,
      remote: { method: "PUT"; path: string; body: unknown } | null,
      entity: { type: string; id: string },
      audit: AuditInput,
      notify: NotifyInput[] = [],
    ) => {
      const seq = ++writeSeq.current;
      const at = new Date().toISOString();
      let next = apply(snapRef.current);
      // Show the audit entry and notifications straight away; shared mode replaces them with the server's copy.
      next = {
        ...next,
        audit: [{ id: `local-${seq}-${at}`, entity_type: entity.type, entity_id: entity.id, actor: modeRef.current === "shared" ? "You" : LOCAL_ACTOR, at, ...audit }, ...next.audit],
        notifications: [
          ...notify.map((n, k) => ({ id: `local-n-${seq}-${k}`, role: n.role, message: n.message, entity_type: entity.type, entity_id: entity.id, actor: LOCAL_ACTOR, read: false, at })),
          ...next.notifications,
        ],
      };
      commit(next);
      if (modeRef.current !== "shared" || !remote) return;
      api(remote.method, remote.path, remote.body)
        .then(() => {
          if (seq === writeSeq.current) {
            writeSeq.current += 1; // let the refresh below apply
            void refresh();
          }
        })
        .catch(() => goLocal("A change couldn't be saved to the shared database, so changes are now saved in this browser only."));
    },
    [commit, goLocal, refresh],
  );

  const addItem = useCallback<Ctx["addItem"]>(
    (input) => {
      const role = input.role ?? defaultRoleFor(input.source);
      const task: Task = {
        id: newId("ACT"),
        title: input.title.slice(0, 300),
        source: input.source,
        owner: input.owner ?? "Unassigned",
        role,
        dueDate: input.dueDate ?? new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
        status: input.status ?? "New",
        expectedValue: input.expectedValue,
        actualResult: null,
        createdAt: new Date().toISOString(),
        disputeId: input.disputeId ?? null,
      };
      write(
        (s) => ({ ...s, tasks: [task, ...s.tasks] }),
        { method: "PUT", path: `/api/workflow/tasks/${task.id}`, body: { data: task, audit: { action: "Created task", detail: `${task.title} (team ${role})` }, notify: [{ role, message: `New task for ${role}: ${task.title}` }] } },
        { type: "task", id: task.id },
        { action: "Created task", detail: `${task.title} (team ${role})` },
        [{ role, message: `New task for ${role}: ${task.title}` }],
      );
      return task.id;
    },
    [write],
  );

  const update = useCallback<Ctx["update"]>(
    (id, patch) => {
      const before = snapRef.current.tasks.find((t) => t.id === id);
      if (!before) return;
      const after: Task = { ...before, ...patch };
      const detail = describeTaskChange(before, after);
      const notify: NotifyInput[] = after.role !== before.role ? [{ role: after.role, message: `Task moved to ${after.role}: ${after.title}` }] : [];
      const audit = { action: "Updated task", detail };
      write(
        (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? after : t)) }),
        { method: "PUT", path: `/api/workflow/tasks/${id}`, body: { data: after, audit, notify } },
        { type: "task", id },
        audit,
        notify,
      );
    },
    [write],
  );

  const saveDispute = useCallback<Ctx["saveDispute"]>(
    (d, audit, notify = []) => {
      write(
        (s) => ({ ...s, disputes: s.disputes.some((x) => x.id === d.id) ? s.disputes.map((x) => (x.id === d.id ? d : x)) : [...s.disputes, d] }),
        { method: "PUT", path: `/api/workflow/disputes/${d.id}`, body: { data: d, audit, notify } },
        { type: "dispute", id: d.id },
        audit,
        notify,
      );
    },
    [write],
  );

  const savePilot = useCallback<Ctx["savePilot"]>(
    (p, audit) => {
      write((s) => ({ ...s, pilot: p }), { method: "PUT", path: "/api/workflow/pilot", body: { data: p, audit } }, { type: "pilot", id: "pilot" }, audit);
    },
    [write],
  );

  const markRead = useCallback<Ctx["markRead"]>(
    (ids) => {
      if (ids.length === 0) return;
      const set = new Set(ids);
      commit({ ...snapRef.current, notifications: snapRef.current.notifications.map((n) => (set.has(n.id) ? { ...n, read: true } : n)) });
      const serverIds = ids.filter((x): x is number => typeof x === "number");
      if (modeRef.current === "shared" && serverIds.length) {
        api("POST", "/api/workflow/notifications/read", { ids: serverIds }).catch(() => {
          /* read markers are best-effort */
        });
      }
    },
    [commit],
  );

  const reset = useCallback(async () => {
    clearUploadedSlice();
    const seed = seedSnapshot();
    writeSeq.current += 1;
    if (modeRef.current === "shared") {
      try {
        await api("POST", "/api/workflow/reset", { tasks: seed.tasks, disputes: seed.disputes, pilot: seed.pilot });
        writeSeq.current += 1;
        commit({ ...seed, audit: [] });
        await refresh();
        return;
      } catch {
        goLocal("Reset couldn't reach the shared database, so the demo was reset in this browser only.");
      }
    }
    commit(seed);
    saveLocal(seed);
  }, [commit, goLocal, refresh]);

  const setViewRole = useCallback((r: Role) => {
    setViewRoleState(r);
    try {
      localStorage.setItem(ROLE_KEY, r);
    } catch {
      /* preference only */
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      mode,
      modeReason,
      items: snap.tasks,
      disputes: snap.disputes,
      pilot: snap.pilot,
      audit: snap.audit,
      notifications: snap.notifications,
      viewRole,
      setViewRole,
      addItem,
      update,
      saveDispute,
      savePilot,
      markRead,
      reset,
    }),
    [mode, modeReason, snap, viewRole, setViewRole, addItem, update, saveDispute, savePilot, markRead, reset],
  );
  return <ActionContext.Provider value={value}>{children}</ActionContext.Provider>;
}

export function useActions() {
  const ctx = useContext(ActionContext);
  if (!ctx) throw new Error("useActions must be used within ActionProvider");
  return ctx;
}

/**
 * Totals for the Action Center and Value tab.
 * Realized counts only confirmed results: recorded task results (for tasks not tied to a dispute)
 * plus money the PBM actually paid back on Recovered or Partially recovered disputes.
 */
export function actionRollup(items: Task[], disputes: Dispute[] = []) {
  const modeled = items.reduce((s, i) => s + i.expectedValue, 0);
  const taskRealized = items.filter((i) => !i.disputeId).reduce((s, i) => s + (i.actualResult ?? 0), 0);
  const disputeRealized = disputes.filter(isWon).reduce((s, d) => s + d.recovered, 0);
  const done = items.filter((i) => i.status === "Done").length;
  const modeledDone = items.filter((i) => i.status === "Done").reduce((s, i) => s + i.expectedValue, 0);
  return { modeled, realized: taskRealized + disputeRealized, taskRealized, disputeRealized, done, modeledDone, count: items.length };
}
