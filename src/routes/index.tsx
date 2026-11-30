import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Activity, AudioLines, Bot, History, Megaphone, KeyRound, Loader2, Menu, PhoneOutgoing, Send, Settings, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { DISPATCH_URL, dispatchCall, keyStatus } from "@/lib/omnidim.functions";
import { buildBody, emptyForm, exampleForm, INCLUDES, parseLanguages, STATUSES, validate, type Action, type FormState } from "@/lib/dispatch";
import { ChipToggle, CopyButton, Field, JsonPanel, PairEditor, TagInput } from "@/components/dispatch/parts";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dispatch Call — OmniDimension Console" },
      { name: "description", content: "Queue outbound OmniDimension voice agent calls with context, languages and post-call actions." },
      { property: "og:title", content: "Dispatch Call — OmniDimension Console" },
      { property: "og:description", content: "Queue outbound OmniDimension voice agent calls securely." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

type Result = { ok: boolean; httpStatus: number; body: unknown };
type Ignored = { channel?: string; code?: string; message?: string };

function Section({ title, desc, children }: { title: string; desc?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function ActionEditor({ kind, a, onChange, error }: { kind: "email" | "webhook"; a: Action; onChange: (a: Action) => void; error?: string | undefined }) {
  return (
    <div className="rounded-md border p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-sm font-medium">{kind}</span>
        <label className="flex items-center gap-2 text-sm">enabled <Switch checked={a.enabled} onCheckedChange={(v) => onChange({ ...a, enabled: v })} /></label>
      </div>
      <div className="mt-3 space-y-3">
        <Field label={kind === "email" ? "Recipients" : "Webhook URL"} error={error}
          hint={kind === "email" ? "Comma-separated email addresses." : "https:// endpoint that receives the payload."}>
          <Input value={a.target} onChange={(e) => onChange({ ...a, target: e.target.value })}
            placeholder={kind === "email" ? "ops@example.com, sales@example.com" : "https://example.com/hooks/omnidim"} />
        </Field>
        <Field label="Include"><ChipToggle options={INCLUDES} value={a.include} onChange={(v) => onChange({ ...a, include: v })} /></Field>
        <Field label="Extracted variables">
          <PairEditor rows={a.extracted_variables} onChange={(v) => onChange({ ...a, extracted_variables: v })}
            fields={[{ name: "key", placeholder: "key" }, { name: "prompt", placeholder: "prompt" }]} addLabel="Add variable" />
        </Field>
        <Field label="Trigger call statuses" hint="If none are selected, defaults to completed and voicemail_detected.">
          <ChipToggle options={STATUSES} value={a.trigger_call_statuses} onChange={(v) => onChange({ ...a, trigger_call_statuses: v })} />
        </Field>
      </div>
    </div>
  );
}

function Dashboard() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const send = useServerFn(dispatchCall);
  const getStatus = useServerFn(keyStatus);
  useEffect(() => { getStatus().then((r) => setConfigured(r.configured)).catch(() => setConfigured(null)); }, [getStatus]);

  const body = useMemo(() => buildBody(form), [form]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error("Please fix the highlighted fields."); return; }
    setLoading(true);
    try {
      const r = await send({ data: body as { agent_id: number; to_number: string } });
      setResult({ ...r, body: JSON.parse(r.body) as unknown });
      if (r.ok) toast.success("Call dispatched — queued for the dialer.");
      else toast.error(`Dispatch failed (${r.httpStatus || "network"})`);
    } catch (err) {
      setResult({ ok: false, httpStatus: 0, body: { error: err instanceof Error ? err.message : "Request failed" } });
      toast.error("Dispatch failed");
    } finally { setLoading(false); }
  }

  const rb = (result?.body ?? {}) as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? v.split("|") : []);
  const ignored = (Array.isArray(rb["post_call_actions_ignored"]) ? rb["post_call_actions_ignored"] : []) as Ignored[];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={cn("fixed inset-y-0 left-0 z-40 w-60 bg-sidebar p-4 text-sidebar-foreground transition-transform lg:static lg:translate-x-0", navOpen ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sidebar-accent-foreground"><Activity className="size-5 text-sidebar-primary" />OmniDimension</div>
          <button className="lg:hidden" aria-label="Close menu" onClick={() => setNavOpen(false)}><X className="size-5" /></button>
        </div>
        <nav className="mt-8 space-y-1 text-sm">
          <a href="#dispatch" className="flex items-center gap-2 rounded-md bg-sidebar-accent px-3 py-2 text-sidebar-accent-foreground"><PhoneOutgoing className="size-4" />Dispatch call</a>
          <Link to="/campaigns" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-sidebar-accent"><Megaphone className="size-4" />Bulk campaigns</Link>
          <Link to="/agents" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-sidebar-accent"><Bot className="size-4" />Create agent</Link>
          <Link to="/voices" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-sidebar-accent"><AudioLines className="size-4" />Voice cloning</Link>
          <Link to="/call-logs" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-sidebar-accent"><History className="size-4" />Call logs</Link>
          <a href="#settings" onClick={() => setNavOpen(false)} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-sidebar-accent"><Settings className="size-4" />Settings</a>
        </nav>
      </aside>
      {navOpen && <div className="fixed inset-0 z-30 bg-foreground/40 lg:hidden" onClick={() => setNavOpen(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setNavOpen(true)}><Menu className="size-5" /></button>
          <h1 className="text-lg font-semibold">Dispatch call</h1>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5 font-mono text-xs">
              <span className={cn("size-2 rounded-full", configured ? "bg-success" : configured === false ? "bg-destructive" : "bg-muted-foreground")} />
              API key {configured ? "configured" : configured === false ? "missing" : "…"}
            </Badge>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => { setForm(exampleForm()); setErrors({}); }}><Sparkles className="size-3.5" />Example data</Button>
          </div>
        </header>

        <main id="dispatch" className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <form onSubmit={onSubmit} className="space-y-6" noValidate>
            <Section title="Call" desc="Required fields to place the call.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="agent_id *" htmlFor="agent_id" error={errors["agent_id"]} hint="Integer ID of the voice agent.">
                  <Input id="agent_id" inputMode="numeric" value={form.agent_id} onChange={(e) => set("agent_id", e.target.value)} placeholder="158910" />
                </Field>
                <Field label="to_number *" htmlFor="to_number" error={errors["to_number"]} hint="Country code with leading +.">
                  <Input id="to_number" value={form.to_number} onChange={(e) => set("to_number", e.target.value)} placeholder="+15551234567" />
                </Field>
                <Field label="user_id" htmlFor="user_id" error={errors["user_id"]} hint="Reseller keys only — act as a client.">
                  <Input id="user_id" inputMode="numeric" value={form.user_id} onChange={(e) => set("user_id", e.target.value)} />
                </Field>
                <Field label="from_number_id" htmlFor="from_number_id" error={errors["from_number_id"]} hint="Leave empty to use the platform default number.">
                  <Input id="from_number_id" inputMode="numeric" value={form.from_number_id} onChange={(e) => set("from_number_id", e.target.value)} />
                </Field>
              </div>
            </Section>

            <Section title="call_context" desc="Passed to the agent during the call.">
              <PairEditor rows={form.call_context} onChange={(v) => set("call_context", v)} fields={[{ name: "key", placeholder: "key" }, { name: "value", placeholder: "value" }]} addLabel="Add field" />
            </Section>
            <Section title="metadata" desc="For your tracking only — not shared with the agent.">
              <PairEditor rows={form.metadata} onChange={(v) => set("metadata", v)} fields={[{ name: "key", placeholder: "key" }, { name: "value", placeholder: "value" }]} addLabel="Add field" />
            </Section>

            <Section title="__languages" desc="Replaces the agent's configured languages for this call only. The first language (highlighted) opens the call.">
              <TagInput value={form.languages} onChange={(v) => set("languages", v)} parse={parseLanguages} />
            </Section>

            <Section title="__post_call_actions" desc="Replaces the agent's post-call actions for this call only. The agent itself is not changed.">
              <ActionEditor kind="email" a={form.email} onChange={(v) => set("email", v)} error={errors["email"]} />
              <ActionEditor kind="webhook" a={form.webhook} onChange={(v) => set("webhook", v)} error={errors["webhook"]} />
            </Section>

            <div className="sticky bottom-0 -mx-4 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
              <Button type="submit" disabled={loading} className="flex-1 gap-2 sm:flex-none">
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}{loading ? "Dispatching…" : "Dispatch call"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => { setForm(emptyForm()); setErrors({}); setResult(null); }}>Reset</Button>
            </div>
          </form>

          <div className="space-y-6 xl:sticky xl:top-20 xl:self-start">
            <JsonPanel title="Request JSON" value={body}
              subtitle={<span className="flex items-center justify-between gap-2"><span><b className="text-primary">POST</b> {DISPATCH_URL}</span><CopyButton text={DISPATCH_URL} label="URL" /></span>} />

            <section className="rounded-lg border bg-card p-4">
              <h2 className="font-semibold">Response</h2>
              {!result ? <p className="mt-2 text-sm text-muted-foreground">No call dispatched yet.</p> : (
                <div className="mt-3 space-y-3 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <Badge className={result.ok ? "bg-success text-primary-foreground" : "bg-destructive text-destructive-foreground"}>{result.ok ? "success" : "error"}</Badge>
                    <Badge variant="outline">HTTP {result.httpStatus || "—"}</Badge>
                  </div>
                  {String(rb["status"] ?? "") === "dispatched" && <p className="rounded-md bg-accent p-2 text-accent-foreground">“dispatched” means the call has been queued for the dialer.</p>}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-xs">
                    {["success", "status", "requestId", "custom_variables_count"].map((k) => (
                      <Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{rb[k] === undefined ? "—" : String(rb[k])}</dd></Fragment>
                    ))}
                    <dt className="text-muted-foreground">languages_applied</dt><dd>{list(rb["languages_applied"]).join(", ") || "—"}</dd>
                    <dt className="text-muted-foreground">languages_ignored</dt><dd>{list(rb["languages_ignored"]).join(", ") || "—"}</dd>
                    <dt className="text-muted-foreground">post_call_actions_applied</dt><dd>{list(rb["post_call_actions_applied"]).join(", ") || "—"}</dd>
                  </dl>
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">post_call_actions_ignored</p>
                    {ignored.length === 0 ? <p className="font-mono text-xs">—</p> : (
                      <ul className="mt-1 space-y-1">
                        {ignored.map((x, i) => (
                          <li key={i} className="rounded-md border border-warning/50 bg-warning/10 p-2 text-xs">
                            <span className="font-mono font-medium">{x.channel}</span> · <code>{x.code}</code><div className="text-muted-foreground">{x.message}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
            {result && <JsonPanel title="Response JSON" value={result.body} />}

            <section id="settings" className="rounded-lg border bg-card p-4">
              <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="size-4" />Settings</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                The OmniDimension key is stored as the server secret <code className="font-mono">OMNIDIM_API_KEY</code> and never sent to the browser. Status: <b>{configured ? "configured" : "not configured"}</b>. To change it, ask in chat to update the secret.
              </p>
              <Input type="password" value="••••••••••••" disabled className="mt-3 font-mono" aria-label="API key (hidden)" />
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
