import { useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Input,
  Label,
  Switch,
} from "@databricks/appkit-ui/react";
import { useNavigate } from "react-router";
import { ArrowRight, ChevronDown, Code2, Database, Lightbulb, ListPlus, PlugZap, Send, User } from "lucide-react";
import { DemoBanner, PageHeader } from "../components/common";
import { GenieIcon } from "../components/evidence";
import { answerFor, SUGGESTIONS, type Answer, type AnswerTag } from "../lib/analyst";
import { actionsFor, LIVE_GENIE_KEY } from "../lib/genieActions";
import { useActions } from "../lib/actionStore";

const tagStyle: Record<AnswerTag, string> = {
  "Verified fact": "bg-[var(--pub-green)]/15 text-[var(--pub-green)] border-[var(--pub-green)]/30",
  "Model prediction": "bg-[var(--pub-blue)]/15 text-[var(--pub-blue)] border-[var(--pub-blue)]/30",
  "Hypothetical scenario": "bg-[var(--pub-orange)]/15 text-[var(--pub-orange)] border-[var(--pub-orange)]/30",
  "Recommended action": "bg-[var(--pub-deep)]/12 text-[var(--pub-deep)] border-[var(--pub-deep)]/30",
  Caution: "bg-[var(--pub-red)]/12 text-[var(--pub-red)] border-[var(--pub-red)]/30",
};

type Msg = { role: "user"; text: string } | { role: "assistant"; q: string; answer: Answer };

export function AiAnalyst() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [showSql, setShowSql] = useState(false);
  const [live, setLive] = useState(() => localStorage.getItem(LIVE_GENIE_KEY) === "on");
  const toggleLive = (on: boolean) => {
    setLive(on);
    localStorage.setItem(LIVE_GENIE_KEY, on ? "on" : "off");
  };
  const endRef = useRef<HTMLDivElement>(null);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const { answer, q: matchedQ } = answerFor(q);
    setMessages((m) => [...m, { role: "user", text: q }, { role: "assistant", q: matchedQ, answer }]);
    setInput("");
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy Genie"
        subtitle="Ask questions in plain language. Answers are computed from the app's data, show their calculation steps, cite the data table used, and tag every statement by how much to trust it."
        icon={<GenieIcon className="h-6 w-6" />}
      >
        <div className="flex items-center gap-2">
          <Label htmlFor="live-toggle" className="text-xs text-[var(--muted-foreground)]">Connect to live Genie space</Label>
          <Switch id="live-toggle" checked={live} onCheckedChange={toggleLive} />
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="sql-toggle" className="text-xs text-[var(--muted-foreground)]">Show generated SQL</Label>
          <Switch id="sql-toggle" checked={showSql} onCheckedChange={setShowSql} />
        </div>
      </PageHeader>

      <DemoBanner>
        Responses are grounded in this app’s synthetic data and are pre-scripted for the demo. Tags: <strong>Verified fact</strong>,
        <strong> Model prediction</strong>, <strong>Hypothetical scenario</strong>, <strong>Recommended action</strong>, <strong>Caution</strong>.
        AI-generated — always verify before acting.
      </DemoBanner>

      {live && (
        <div className="flex items-start gap-2 rounded-md border border-[var(--pub-orange)]/40 bg-[var(--pub-orange)]/10 p-3 text-xs">
          <PlugZap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pub-orange)]" aria-hidden />
          <span>
            <strong>No Genie space is connected to this app yet,</strong> so answers stay scripted. To go live, an admin attaches a Genie space built on
            the pharmacy tables to this app; questions would then run against that data as the signed-in user.
          </span>
        </div>
      )}

      {/* Suggested questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.q}
            onClick={() => ask(s.q)}
            className="rounded-full border border-[var(--pub-green)]/40 bg-[var(--secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--pub-deep)] hover:bg-[var(--pub-green)]/15 transition-colors"
          >
            {s.q}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="space-y-4">
        {messages.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center">
              <GenieIcon className="mx-auto h-9 w-9" />
              <p className="mt-2 font-semibold">Ask a question or pick a suggestion above</p>
              <p className="text-sm text-[var(--muted-foreground)]">Every answer shows its math, the data table it used, and a trust tag per statement.</p>
            </CardContent>
          </Card>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="flex items-start gap-2 max-w-[85%]">
                <div className="rounded-2xl rounded-tr-sm bg-[var(--pub-deep)] px-4 py-2 text-sm text-white">{m.text}</div>
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--muted)]">
                  <User className="h-4 w-4" />
                </div>
              </div>
            </div>
          ) : (
            <AssistantMessage key={i} q={m.q} answer={m.answer} showSql={showSql} />
          ),
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        className="sticky bottom-3 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-card p-2 shadow-lg"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about profitability, PBMs, stores, customers…"
          className="border-0 shadow-none focus-visible:ring-0"
          aria-label="Ask Pharmacy Genie"
        />
        <Button type="submit" disabled={!input.trim()}>
          <Send className="h-4 w-4" /> Ask
        </Button>
      </form>
    </div>
  );
}

function AssistantMessage({ q, answer, showSql }: { q: string; answer: Answer; showSql: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--secondary)]">
        <GenieIcon className="h-4 w-4" />
      </div>
      <Card className="flex-1 min-w-0">
        <CardContent className="pt-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[var(--foreground)]">{q}</p>
          </div>

          <div className="space-y-2">
            {answer.statements.map((s, i) => (
              <div key={i} className="flex items-start gap-2">
                <Badge variant="outline" className={`shrink-0 text-[10px] font-semibold ${tagStyle[s.tag]}`}>{s.tag}</Badge>
                <p className="text-sm text-[var(--foreground)]">{s.text}</p>
              </div>
            ))}
          </div>

          {answer.alternatives && (
            <div className="rounded-md border border-[var(--border)] bg-[var(--muted)]/40 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                <Lightbulb className="h-3.5 w-3.5" /> Alternative strategies
              </p>
              <ul className="space-y-1.5">
                {answer.alternatives.map((a, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 text-sm">
                    <span>{a.label}</span>
                    <span className="shrink-0 font-semibold text-[var(--pub-green)]">{a.impact}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Collapsible>
            <CollapsibleTrigger className="flex items-center gap-1 text-xs font-semibold text-[var(--pub-green)]">
              <ChevronDown className="h-3.5 w-3.5" /> Show calculation steps
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-[var(--muted-foreground)]">
                {answer.steps.map((s, i) => (
                  <li key={i} className="font-mono">{s}</li>
                ))}
              </ol>
            </CollapsibleContent>
          </Collapsible>

          <GenieActionBar q={q} />

          <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <Database className="h-3.5 w-3.5" /> Data source: <code className="text-[var(--foreground)]">{answer.dataTable}</code>
          </div>

          {showSql && (
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                <Code2 className="h-3.5 w-3.5" /> Generated SQL
              </p>
              <pre className="overflow-auto rounded-md bg-[var(--pub-charcoal)] p-3 text-xs leading-relaxed text-[#d6e8cf] font-mono">{answer.sql}</pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function GenieActionBar({ q }: { q: string }) {
  const navigate = useNavigate();
  const { items, addItem } = useActions();
  const actions = actionsFor(q);
  if (actions.length === 0) return null;
  return (
    <div className="rounded-md border border-[var(--pub-green)]/30 bg-[var(--secondary)] p-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--pub-deep)]">Act on this</p>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => {
          if (a.kind === "open") {
            return (
              <Button key={a.label} size="sm" variant="outline" className="h-7 text-xs" onClick={() => void navigate(a.to)}>
                {a.label} <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            );
          }
          const exists = items.some((t) => t.title === a.title);
          return (
            <Button
              key={a.label}
              size="sm"
              className="h-7 text-xs"
              disabled={exists}
              onClick={() => addItem({ title: a.title, source: "Pharmacy Genie", expectedValue: a.value, role: a.role })}
            >
              <ListPlus className="h-3.5 w-3.5" /> {exists ? "Task created" : `${a.label} (${a.role})`}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
