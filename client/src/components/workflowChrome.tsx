// App-wide workflow controls: storage-mode banner, "viewing as" team picker and notification bell.
import { useMemo } from "react";
import { useNavigate } from "react-router";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@databricks/appkit-ui/react";
import { Bell, CloudOff, Database, Users } from "lucide-react";
import { useActions } from "../lib/actionStore";
import { daysUntil } from "../lib/disputes";
import { ROLES, type Role } from "../lib/workflowTypes";

const isRole = (v: string): v is Role => (ROLES as readonly string[]).includes(v);

export function StorageBanner() {
  const { mode, modeReason } = useActions();
  if (mode !== "local") return null;
  return (
    <div className="no-print flex items-center gap-2 border-b border-[var(--pub-orange)]/40 bg-[var(--pub-orange)]/10 px-4 md:px-6 py-1.5 text-xs text-[var(--foreground)]">
      <CloudOff className="h-3.5 w-3.5 text-[var(--pub-orange)]" aria-hidden />
      <span>
        <strong>Local mode: not shared.</strong> {modeReason ?? "Changes are saved in this browser only."} Other viewers won’t see your tasks or
        disputes.
      </span>
    </div>
  );
}

export function StorageChip() {
  const { mode } = useActions();
  if (mode === "loading") return <span className="text-[11px] text-white/70">Connecting…</span>;
  return mode === "shared" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/90" title="Tasks and disputes are saved to the shared database. Everyone sees the same records.">
      <Database className="h-3 w-3" aria-hidden /> Shared
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pub-orange)] px-2 py-0.5 text-[11px] font-semibold text-white" title="Saved in this browser only">
      <CloudOff className="h-3 w-3" aria-hidden /> Local mode
    </span>
  );
}

export function RoleSwitcher() {
  const { viewRole, setViewRole } = useActions();
  return (
    <div className="flex items-center gap-1.5">
      <Users className="h-3.5 w-3.5 text-white/70" aria-hidden />
      <span className="hidden lg:inline text-[11px] text-white/70">Viewing as</span>
      <Select value={viewRole} onValueChange={(v) => isRole(v) && setViewRole(v)}>
        <SelectTrigger className="h-7 w-[140px] border-white/20 bg-white/10 text-xs text-white" aria-label="Viewing as team">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROLES.map((r) => (
            <SelectItem key={r} value={r}>
              {r}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

type Alert = { key: string; text: string; when: string; unread: boolean; to: string; notificationId?: number | string };

export function NotificationBell() {
  const { notifications, items, disputes, viewRole, markRead } = useActions();
  const navigate = useNavigate();

  const alerts = useMemo<Alert[]>(() => {
    const list: Alert[] = [];
    for (const t of items) {
      if (t.role !== viewRole || t.status === "Done" || !t.dueDate) continue;
      const d = daysUntil(t.dueDate);
      if (d <= 3) list.push({ key: `due-${t.id}`, text: `${d < 0 ? "Overdue" : d === 0 ? "Due today" : `Due in ${d} day${d === 1 ? "" : "s"}`}: ${t.title}`, when: t.dueDate, unread: true, to: "/actions" });
    }
    if (viewRole === "Finance" || viewRole === "Legal") {
      for (const d of disputes) {
        if (d.stage !== "Identified" && d.stage !== "Ready to submit") continue;
        const days = daysUntil(d.appealDeadline);
        if (days <= 7) list.push({ key: `appeal-${d.id}`, text: `Appeal deadline ${days < 0 ? "passed" : `in ${days} day${days === 1 ? "" : "s"}`}: ${d.id} (${d.pbm})`, when: d.appealDeadline, unread: true, to: "/leakage" });
      }
    }
    for (const n of notifications) {
      if (n.role !== viewRole) continue;
      list.push({ key: `n-${n.id}`, text: n.message, when: new Date(n.at).toLocaleString(), unread: !n.read, to: n.entity_type === "dispute" ? "/leakage" : "/actions", notificationId: n.id });
    }
    return list.slice(0, 30);
  }, [notifications, items, disputes, viewRole]);

  const unreadCount = alerts.filter((a) => a.unread).length;
  const markAll = () => markRead(alerts.flatMap((a) => (a.notificationId !== undefined && a.unread ? [a.notificationId] : [])));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-8 w-8 text-white hover:bg-white/10" aria-label={`Notifications, ${unreadCount} unread`}>
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--pub-orange)] px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">For the {viewRole} team. Inside this app only; no email is sent.</p>
          </div>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={markAll} disabled={unreadCount === 0}>
            Mark read
          </Button>
        </div>
        <ul className="max-h-[360px] overflow-y-auto">
          {alerts.length === 0 && <li className="px-3 py-6 text-center text-xs text-[var(--muted-foreground)]">Nothing needs the {viewRole} team right now.</li>}
          {alerts.map((a) => (
            <li key={a.key}>
              <button
                className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-[var(--muted)]"
                onClick={() => {
                  if (a.notificationId !== undefined) markRead([a.notificationId]);
                  void navigate(a.to);
                }}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.unread ? "bg-[var(--pub-orange)]" : "bg-transparent"}`} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs break-words">{a.text}</span>
                  <span className="block text-[10px] text-[var(--muted-foreground)]">{a.when}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
