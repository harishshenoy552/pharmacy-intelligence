import { useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { Check, History, Plus, RotateCcw, X } from "lucide-react";
import { DemoBanner, KpiTile, PageHeader, PriceTag, statusTone } from "../components/common";
import { EvidenceTag } from "../components/evidence";
import { fmt } from "../lib/format";
import { actionRollup, useActions } from "../lib/actionStore";
import { daysUntil } from "../lib/disputes";
import { ROLES, TASK_STATUSES, type Role, type Task, type TaskStatus } from "../lib/workflowTypes";

const isStatus = (v: string): v is TaskStatus => (TASK_STATUSES as readonly string[]).includes(v);
const isRole = (v: string): v is Role => (ROLES as readonly string[]).includes(v);
type Queue = "all" | "mine" | Role;

function DueCell({ task }: { task: Task }) {
  if (!task.dueDate) return <span className="text-xs text-[var(--muted-foreground)]">—</span>;
  const d = daysUntil(task.dueDate);
  const late = task.status !== "Done" && d < 0;
  const soon = task.status !== "Done" && d >= 0 && d <= 3;
  return (
    <span className={`text-xs tabular-nums ${late ? "font-semibold text-[var(--pub-red)]" : soon ? "font-semibold text-[var(--pub-orange)]" : ""}`}>
      {task.dueDate}
      {late ? " · overdue" : soon ? ` · ${d}d` : ""}
    </span>
  );
}

export function ActionCenter() {
  const { items, disputes, update, addItem, reset, audit, mode, viewRole } = useActions();
  const roll = useMemo(() => actionRollup(items, disputes), [items, disputes]);
  const [queue, setQueue] = useState<Queue>("all");
  const [newTitle, setNewTitle] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newRole, setNewRole] = useState<Role>("Pharmacy Ops");
  const [newDue, setNewDue] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [ownerDrafts, setOwnerDrafts] = useState<Record<string, string>>({});
  const [historyFor, setHistoryFor] = useState<Task | "all" | null>(null);
  const [resetting, setResetting] = useState(false);

  const queueRole: Role | null = queue === "all" ? null : queue === "mine" ? viewRole : queue;
  const shown = queueRole ? items.filter((t) => t.role === queueRole) : items;
  const openCount = (r: Role) => items.filter((t) => t.role === r && t.status !== "Done").length;

  const addCustom = () => {
    if (!newTitle.trim()) return;
    addItem({ title: newTitle.trim(), source: "Action Center", expectedValue: Number(newValue) || 0, role: newRole, dueDate: newDue || undefined });
    setNewTitle("");
    setNewValue("");
    setNewDue("");
  };

  const commitResult = (t: Task) => {
    const v = drafts[t.id];
    if (v === undefined) return;
    const next = v === "" ? null : Number(v);
    if (next !== null && !Number.isFinite(next)) return;
    if (next !== t.actualResult) update(t.id, { actualResult: next });
    setDrafts(({ [t.id]: _drop, ...rest }) => rest);
  };
  const commitOwner = (t: Task) => {
    const v = ownerDrafts[t.id];
    if (v === undefined) return;
    const owner = v.trim() || "Unassigned";
    if (owner !== t.owner) update(t.id, { owner, status: t.status === "New" && owner !== "Unassigned" ? "Assigned" : t.status });
    setOwnerDrafts(({ [t.id]: _drop, ...rest }) => rest);
  };

  const history = historyFor === "all" ? audit : historyFor ? audit.filter((a) => a.entity_type === "task" && a.entity_id === historyFor.id) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Action Center"
        subtitle="Every opportunity from every tab lands here. Route it to a team, give it an owner and a due date, move it through the workflow and record the actual result. Every change is logged."
      >
        <Button variant="outline" size="sm" onClick={() => setHistoryFor("all")}>
          <History className="h-3.5 w-3.5" /> Activity log
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={resetting}
          onClick={() => {
            setResetting(true);
            void reset().finally(() => setResetting(false));
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" /> {resetting ? "Resetting…" : "Reset demo"}
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile label="Open tasks" value={fmt.int(items.filter((t) => t.status !== "Done").length)} comparison={`${fmt.int(roll.count)} total`} accent="blue" tier="Observed" />
        <KpiTile label="Modeled value" value={fmt.currency(roll.modeled)} comparison="sum of expected value" accent="green" tier="Recoverable" />
        <KpiTile label="Completed" value={`${roll.done} done`} comparison={`${fmt.currency(roll.modeledDone)} modeled`} accent="green" tier="Observed" />
        <KpiTile
          label="Realized value"
          value={fmt.currency(roll.realized)}
          comparison={`${fmt.currency(roll.disputeRealized)} confirmed PBM recoveries + ${fmt.currency(roll.taskRealized)} recorded results`}
          accent="orange"
          tier="Realized"
        />
      </div>

      <DemoBanner>
        {mode === "shared" ? (
          <>Tasks are saved to the shared database: everyone who opens the app sees the same list, and it refreshes every few seconds.</>
        ) : (
          <>Tasks are saved in this browser only right now.</>
        )}{" "}
        Notifications appear in the bell inside this app; nothing is emailed or sent outside it. <strong>Reset demo</strong> restores the sample
        tasks, disputes and pilot plan for everyone. All values are synthetic.
      </DemoBanner>

      {/* Queues */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Team queues">
        {(
          [
            ["all", `All teams (${items.filter((t) => t.status !== "Done").length})`],
            ["mine", `My queue: ${viewRole} (${openCount(viewRole)})`],
            ...ROLES.map((r) => [r, `${r} (${openCount(r)})`] as const),
          ] as const
        ).map(([q, label]) => (
          <Button key={q} role="tab" aria-selected={queue === q} size="sm" variant={queue === q ? "default" : "outline"} onClick={() => setQueue(q)}>
            {label}
          </Button>
        ))}
      </div>

      {/* Add custom */}
      <Card>
        <CardHeader>
          <CardTitle>Add a task</CardTitle>
          <CardDescription>Capture an action raised in the meeting and route it to a team</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <label htmlFor="new-title" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Title</label>
              <Input id="new-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Pilot medication therapy management" />
            </div>
            <div className="w-[160px]">
              <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Team</label>
              <Select value={newRole} onValueChange={(v) => isRole(v) && setNewRole(v)}>
                <SelectTrigger aria-label="Team"><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map((r) => (<SelectItem key={r} value={r}>{r}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="w-[160px]">
              <label htmlFor="new-due" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Due date</label>
              <Input id="new-due" type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
            </div>
            <div className="w-[150px]">
              <label htmlFor="new-value" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Expected value ($)</label>
              <Input id="new-value" type="number" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="250000" />
            </div>
            <Button onClick={addCustom} disabled={!newTitle.trim()}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{queueRole ? `${queueRole} queue` : "All tasks"}</CardTitle>
            <span className="text-xs text-[var(--muted-foreground)]">
              Recording an actual result moves a task to <strong>Realized</strong>. Dispute tasks take their result from the confirmed PBM recovery.
            </span>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Actual result</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((it) => {
                const linked = it.disputeId ? disputes.find((d) => d.id === it.disputeId) : undefined;
                const linkedRecovered = linked && (linked.stage === "Recovered" || linked.stage === "Partially recovered") ? linked.recovered : null;
                const realized = it.disputeId ? linkedRecovered != null : it.actualResult != null;
                return (
                  <TableRow key={it.id}>
                    <TableCell className="w-[260px] min-w-[220px] whitespace-normal align-top">
                      <p className="font-medium break-words">{it.title}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        <span className="font-mono">{it.id}</span> · {it.source}
                        {linked ? ` · dispute ${linked.stage.toLowerCase()}` : ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Select value={it.role} onValueChange={(v) => isRole(v) && update(it.id, { role: v })}>
                        <SelectTrigger className="w-[140px] h-8 text-xs" aria-label="Team"><SelectValue /></SelectTrigger>
                        <SelectContent>{ROLES.map((r) => (<SelectItem key={r} value={r}>{r}</SelectItem>))}</SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        aria-label="Owner"
                        className="w-[150px] h-8 text-xs"
                        value={ownerDrafts[it.id] ?? it.owner}
                        onChange={(e) => setOwnerDrafts((d) => ({ ...d, [it.id]: e.target.value }))}
                        onBlur={() => commitOwner(it)}
                        onKeyDown={(e) => e.key === "Enter" && commitOwner(it)}
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <DueCell task={it} />
                    </TableCell>
                    <TableCell>
                      <Select value={it.status} onValueChange={(v) => isStatus(v) && update(it.id, { status: v })}>
                        <SelectTrigger className="w-[125px] h-8 text-xs" aria-label="Status"><SelectValue /></SelectTrigger>
                        <SelectContent>{TASK_STATUSES.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}</SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <EvidenceTag tier={realized ? "Realized" : "Recoverable"} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.currency(it.expectedValue)}</TableCell>
                    <TableCell className="text-right">
                      {it.disputeId ? (
                        <span className="text-xs tabular-nums text-[var(--muted-foreground)]">{linkedRecovered != null ? fmt.currency(linkedRecovered) : "awaiting PBM"}</span>
                      ) : (
                        <Input
                          type="number"
                          aria-label="Actual result"
                          className="ml-auto w-[110px] h-8 text-xs text-right"
                          placeholder="—"
                          value={drafts[it.id] ?? (it.actualResult ?? "")}
                          onChange={(e) => setDrafts((d) => ({ ...d, [it.id]: e.target.value }))}
                          onBlur={() => commitResult(it)}
                          onKeyDown={(e) => e.key === "Enter" && commitResult(it)}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--pub-green)]" title="Approve (mark Done)" aria-label="Approve" onClick={() => update(it.id, { status: "Done" })}>
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--pub-orange)]" title="Reject (back to New)" aria-label="Reject" onClick={() => update(it.id, { status: "New", actualResult: null })}>
                          <X className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="History" aria-label="History" onClick={() => setHistoryFor(it)}>
                          <History className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-sm text-[var(--muted-foreground)] py-8">
                    {queueRole ? `Nothing in the ${queueRole} queue.` : "No tasks yet. Add one above, or use “Take action” on other tabs."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2 text-xs text-[var(--muted-foreground)]">
        {TASK_STATUSES.map((s) => (
          <PriceTag key={s} tone={statusTone(s)}>{s}</PriceTag>
        ))}
      </div>

      <Sheet open={historyFor !== null} onOpenChange={(o) => !o && setHistoryFor(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{historyFor === "all" ? "Activity log" : "Task history"}</SheetTitle>
            <SheetDescription>
              {historyFor === "all" ? "Every change to tasks, disputes and the pilot plan, newest first." : historyFor ? historyFor.title : ""}
            </SheetDescription>
          </SheetHeader>
          <ol className="mt-2 space-y-3 px-4 pb-6">
            {history.length === 0 && <li className="text-xs text-[var(--muted-foreground)]">No changes recorded yet.</li>}
            {history.map((a) => (
              <li key={a.id} className="border-l-2 border-[var(--pub-green)] pl-3">
                <p className="text-sm font-semibold">
                  {a.action}
                  {historyFor === "all" && <span className="ml-1 font-mono text-[11px] font-normal text-[var(--muted-foreground)]">{a.entity_id}</span>}
                </p>
                <p className="text-xs break-words">{a.detail}</p>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  {a.actor} · {new Date(a.at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        </SheetContent>
      </Sheet>
    </div>
  );
}
