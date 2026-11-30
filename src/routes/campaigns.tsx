import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Rocket, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Field, JsonPanel } from "@/components/dispatch/parts";
import { ConditionsEditor, ContactsEditor, selCls } from "@/components/campaigns/editors";
import { createBulkCampaign } from "@/lib/campaigns.functions";
import { activeContacts, BULK_CREATE_URL, buildCampaignBody, emptyCampaign, exampleCampaign, matches, RETRY_SCHEDULES, STRATEGIES, UNANSWERED_MODES, validateCampaign, zonedToUtc, type CampaignForm, type Contact } from "@/lib/campaigns";
import { friendlyError } from "@/lib/calllogs";

export const Route = createFileRoute("/campaigns")({
  head: () => ({
    meta: [
      { title: "Bulk Call Campaigns — OmniDimension Console" },
      { name: "description", content: "Create OmniDimension bulk call campaigns with contacts, filters, number rotation, scheduling and retries." },
      { property: "og:title", content: "Bulk Call Campaigns — OmniDimension Console" },
      { property: "og:description", content: "Build and launch OmniDimension bulk call campaigns." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampaignsPage,
});

const TIMEZONES = ["UTC", "Asia/Kolkata", "America/New_York", "America/Chicago", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Dubai", "Asia/Singapore", "Australia/Sydney"];

function Section({ title, desc, right, children }: { title: string; desc?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{title}</h2>{desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}</div>{right}</div>
      {children && <div className="mt-4 space-y-4">{children}</div>}
    </section>
  );
}
const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex shrink-0 items-center gap-2 text-sm">{label}<Switch checked={checked} onCheckedChange={onChange} aria-label={label} /></label>
);

type Created = { ok: boolean; httpStatus: number; body: Record<string, unknown>; contacts: Contact[]; draft: boolean; dynamic: boolean };

function CampaignsPage() {
  const [f, setF] = useState<CampaignForm>(emptyCampaign);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<Created | null>(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const create = useServerFn(createBulkCampaign);
  const set = <K extends keyof CampaignForm>(k: K, v: CampaignForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const body = useMemo(() => buildCampaignBody(f), [f]);
  const contacts = activeContacts(f);
  const matched = contacts.filter((c) => matches(c, f.conditions)).length;

  const tzPreview = useMemo(() => {
    if (!f.is_scheduled || !f.scheduled_datetime) return "";
    try {
      const d = zonedToUtc(f.scheduled_datetime, f.timezone);
      const local = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "short" }).format(d);
      return `${f.scheduled_datetime.replace("T", " ")} in ${f.timezone} = ${d.toISOString().slice(0, 16).replace("T", " ")} UTC = ${local} (your time)`;
    } catch { return ""; }
  }, [f.is_scheduled, f.scheduled_datetime, f.timezone]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateCampaign(f); setErrors(errs);
    if (Object.keys(errs).length) { toast.error("Please fix the highlighted fields."); return; }
    setLoading(true);
    try {
      const r = await create({ data: body as { name: string; phone_number_id: string } });
      const parsed = JSON.parse(r.body) as Record<string, unknown>;
      setRes({ ok: r.ok, httpStatus: r.httpStatus, body: parsed, contacts, draft: f.save_as_draft, dynamic: f.is_dynamic });
      if (r.ok) toast.success(f.save_as_draft ? "Draft campaign saved." : "Campaign created.");
      else toast.error(friendlyError(r.httpStatus, parsed));
    } catch (err) {
      setRes({ ok: false, httpStatus: 0, body: { error: err instanceof Error ? err.message : "Request failed" }, contacts, draft: false, dynamic: false });
    } finally { setLoading(false); }
  }

  const rb = res?.body ?? {};
  const pick = (k: string) => { const d = rb["data"] as Record<string, unknown> | undefined; return rb[k] ?? d?.[k] ?? (rb["filtering"] as Record<string, unknown> | undefined)?.[k]; };
  const status = res ? String(pick("status") ?? (res.dynamic && !res.contacts.length ? "waiting" : res.draft ? "draft" : "—")) : "";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Dispatch</Link>
        <h1 className="text-lg font-semibold">Bulk call campaigns</h1>
        <div className="ml-auto flex gap-2">
          <Link to="/call-logs" className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">Call logs</Link>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => { setF(exampleCampaign()); setErrors({}); }}><Sparkles className="size-3.5" />Example data</Button>
        </div>
      </header>

      <main className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <Section title="Campaign basics" desc="The agent attached to the phone number runs the calls. If an agent ID is given, that agent is used instead. The phone number must belong to your account.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Campaign name *" htmlFor="name" error={errors["name"]}><Input id="name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Customer follow-ups" /></Field>
              <Field label="Phone number ID *" htmlFor="pnid" error={errors["phone_number_id"]}><Input id="pnid" inputMode="numeric" value={f.phone_number_id} onChange={(e) => set("phone_number_id", e.target.value)} placeholder="177" /></Field>
              <Field label="Agent ID (bot_id)" htmlFor="bot_id" error={errors["bot_id"]} hint="Optional — overrides the number's agent."><Input id="bot_id" inputMode="numeric" value={f.bot_id} onChange={(e) => set("bot_id", e.target.value)} /></Field>
              <Field label="Concurrent call limit" htmlFor="ccl" error={errors["concurrent_call_limit"]}><Input id="ccl" inputMode="numeric" value={f.concurrent_call_limit} onChange={(e) => set("concurrent_call_limit", e.target.value)} /></Field>
            </div>
            <div className="flex flex-wrap gap-6">
              <Toggle label="Save as draft" checked={f.save_as_draft} onChange={(v) => set("save_as_draft", v)} />
              <Toggle label="Dynamic campaign" checked={f.is_dynamic} onChange={(v) => set("is_dynamic", v)} />
            </div>
            {f.save_as_draft && <p className="text-xs text-muted-foreground">Drafts are created without dialing. You can add contacts later in batches of up to 1,000, set concurrency and calling hours, then start the campaign.</p>}
            {f.is_dynamic && <p className="text-xs text-muted-foreground">Dynamic campaigns are created without contacts and wait for contacts to be added later.</p>}
          </Section>

          {!f.is_dynamic && (
            <Section title="Contacts" desc="phone_number is required. Every other field is sent to the agent as context for that call."
              right={<Badge variant="outline" className="font-mono">{contacts.length} contacts</Badge>}>
              <ContactsEditor columns={f.columns} contacts={f.contacts} conditions={f.conditions} onChange={(cols, rows) => setF((x) => ({ ...x, columns: cols, contacts: rows }))} />
              {errors["contacts"] && <p className="text-xs text-destructive">{errors["contacts"]}</p>}
            </Section>
          )}

          <Section title="Filtering (call_conditions)" desc="Optional. All conditions must pass for a contact to be called. Values are compared as text (numbers for greater/less than).">
            <ConditionsEditor value={f.conditions} columns={f.columns} onChange={(v) => set("conditions", v)} />
            {errors["conditions"] && <p className="text-xs text-destructive">{errors["conditions"]}</p>}
            {f.conditions.length > 0 && !f.is_dynamic && <p className="rounded-md bg-accent p-2 text-sm text-accent-foreground">Preview: <b>{matched}</b> of {contacts.length} contacts match and will be called; <b>{contacts.length - matched}</b> will be skipped.</p>}
          </Section>

          <Section title="Number rotation" right={<Toggle label="Enable" checked={f.rotationOn} onChange={(v) => set("rotationOn", v)} />}
            desc="Lower sequence values dial first. The main phone number ID is not added to the rotation automatically — add it here if you want it used.">
            {f.rotationOn && <>
              {f.rotation.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_8rem_auto] gap-2">
                  <Input aria-label="Rotation phone number ID" placeholder="phone_number_id" inputMode="numeric" value={r.phone_number_id} onChange={(e) => set("rotation", f.rotation.map((x, j) => (j === i ? { ...x, phone_number_id: e.target.value } : x)))} />
                  <select aria-label="Sequence" className={selCls} value={r.sequence} onChange={(e) => set("rotation", f.rotation.map((x, j) => (j === i ? { ...x, sequence: e.target.value } : x)))}>
                    {Array.from({ length: Math.max(10, f.rotation.length) }, (_, k) => String(k + 1)).map((s) => <option key={s} value={s}>sequence {s}</option>)}
                  </select>
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove rotation number" onClick={() => set("rotation", f.rotation.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => set("rotation", [...f.rotation, { phone_number_id: "", sequence: String(f.rotation.length + 1) }])}><Plus className="size-3.5" />Add number</Button>
              {errors["rotation"] && <p className="text-xs text-destructive">{errors["rotation"]}</p>}
              <p className="rounded-md border border-warning/50 bg-warning/10 p-2 text-xs">Check that each rotation number has the same agent attached (or none). A number with a different agent attached can make calls run with that other agent{f.bot_id ? "" : " — setting an Agent ID above avoids this"}.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Strategy" htmlFor="strategy"><select id="strategy" className={selCls} value={f.strategy} onChange={(e) => set("strategy", e.target.value)}>{STRATEGIES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                {f.strategy !== "cpr_threshold" && <Field label="Calls per number" htmlFor="cpn" error={errors["calls_per_number"]}><Input id="cpn" inputMode="numeric" value={f.calls_per_number} onChange={(e) => set("calls_per_number", e.target.value)} /></Field>}
                {f.strategy !== "fixed_count" && <>
                  <Field label="Health threshold" htmlFor="ht" error={errors["health_threshold"]} hint="Rotate when a number's health drops below this."><Input id="ht" inputMode="decimal" value={f.health_threshold} onChange={(e) => set("health_threshold", e.target.value)} /></Field>
                  <Field label="When all numbers are unhealthy" htmlFor="fb"><select id="fb" className={selCls} value={f.fallback} onChange={(e) => set("fallback", e.target.value)}><option value="pause">pause</option><option value="continue_best">continue_best</option></select></Field>
                </>}
              </div>
            </>}
          </Section>

          <Section title="Scheduling" right={<Toggle label="Schedule" checked={f.is_scheduled} onChange={(v) => set("is_scheduled", v)} />} desc="Off = start immediately.">
            {f.is_scheduled && <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Date & time" htmlFor="sdt" error={errors["scheduled_datetime"]}><Input id="sdt" type="datetime-local" value={f.scheduled_datetime} onChange={(e) => set("scheduled_datetime", e.target.value)} /></Field>
                <Field label="Timezone" htmlFor="tz"><select id="tz" className={selCls} value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</select></Field>
              </div>
              {tzPreview && <p className="rounded-md bg-accent p-2 font-mono text-xs text-accent-foreground">{tzPreview}</p>}
            </>}
          </Section>

          <Section title="Retries" right={<Toggle label="Auto retry" checked={f.retryOn} onChange={(v) => set("retryOn", v)} />} desc="When off, no retry configuration is sent.">
            {f.retryOn && <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Retry schedule" htmlFor="rs"><select id="rs" className={selCls} value={f.auto_retry_schedule} onChange={(e) => set("auto_retry_schedule", e.target.value)}>{RETRY_SCHEDULES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                <Field label="Retry limit (1–10)" htmlFor="rl" error={errors["retry_limit"]}><Input id="rl" inputMode="numeric" value={f.retry_limit} onChange={(e) => set("retry_limit", e.target.value)} /></Field>
                <Field label="Retry after days" htmlFor="rd"><Input id="rd" inputMode="numeric" value={f.retry_schedule_days} onChange={(e) => set("retry_schedule_days", e.target.value)} /></Field>
                <Field label="Retry after hours" htmlFor="rh"><Input id="rh" inputMode="numeric" value={f.retry_schedule_hours} onChange={(e) => set("retry_schedule_hours", e.target.value)} /></Field>
                <Field label="Unanswered-call retries" htmlFor="um"><select id="um" className={selCls} value={f.unanswered_mode} onChange={(e) => set("unanswered_mode", e.target.value)}>{UNANSWERED_MODES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                {f.unanswered_mode === "no_reply_or_short" && <Field label="Short call max seconds (1–120)" htmlFor="ums" error={errors["retry_unanswered_max_seconds"]}><Input id="ums" inputMode="numeric" value={f.retry_unanswered_max_seconds} onChange={(e) => set("retry_unanswered_max_seconds", e.target.value)} /></Field>}
              </div>
              <Field label="Retry steps (optional)" hint="Different delays between each retry.">
                <div className="space-y-2">
                  {f.retry_steps.map((s, i) => (
                    <div key={i} className="grid grid-cols-[3rem_1fr_1fr_auto] items-center gap-2 text-sm">
                      <span className="text-muted-foreground">#{i + 1}</span>
                      <Input aria-label={`Step ${i + 1} days`} placeholder="days" inputMode="numeric" value={s.days} onChange={(e) => set("retry_steps", f.retry_steps.map((x, j) => (j === i ? { ...x, days: e.target.value } : x)))} />
                      <Input aria-label={`Step ${i + 1} hours`} placeholder="hours" inputMode="numeric" value={s.hours} onChange={(e) => set("retry_steps", f.retry_steps.map((x, j) => (j === i ? { ...x, hours: e.target.value } : x)))} />
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove step" onClick={() => set("retry_steps", f.retry_steps.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => set("retry_steps", [...f.retry_steps, { days: "", hours: "" }])}><Plus className="size-3.5" />Add step</Button>
                </div>
              </Field>
            </>}
          </Section>

          <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
            <Button type="submit" disabled={loading} className="gap-2">{loading ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}{f.save_as_draft ? "Save draft" : "Create campaign"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setF(emptyCampaign()); setErrors({}); setRes(null); }}>Reset</Button>
            <span className="ml-auto text-xs text-muted-foreground">{f.is_dynamic ? "Dynamic — no contacts" : `${contacts.length} contacts${f.conditions.length ? `, ${matched} match` : ""}`}</span>
          </div>
        </form>

        <div className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <JsonPanel title="Request JSON" value={body} subtitle={<span><b className="text-primary">POST</b> {BULK_CREATE_URL}</span>} />
          {res && (
            <section className="rounded-lg border bg-card p-4 text-sm">
              <h2 className="font-semibold">Result</h2>
              {!res.ok ? <p role="alert" className="mt-2 rounded-md border border-destructive/50 bg-destructive/10 p-2">{friendlyError(res.httpStatus, res.body)}</p> : (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-2"><Badge className="bg-success text-primary-foreground">created</Badge><Badge variant="outline" className="font-mono">status: {status}</Badge>{res.draft && <Badge variant="secondary">Draft</Badge>}</div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
                    {["id", "campaign_id", "bulk_call_id", "total_contacts", "filtered_contacts", "skipped_contacts", "filtered_percentage"].map((k) => (
                      <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{pick(k) === undefined ? "—" : String(pick(k))}</dd></div>
                    ))}
                  </dl>
                  {res.dynamic && !res.contacts.length && <p className="rounded-md bg-accent p-2 text-accent-foreground">This dynamic campaign is <b>waiting</b> for contacts to be added.</p>}
                  {res.draft && <Button className="gap-2" onClick={() => setConfirmStart(true)}><Rocket className="size-4" />Start campaign</Button>}
                  {res.contacts.length > 0 && (
                    <div className="max-h-64 overflow-auto rounded-md border">
                      <table className="w-full text-xs"><tbody>
                        {res.contacts.map((c, i) => { const ok = matches(c, f.conditions); return (
                          <tr key={i} className="border-b"><td className="px-2 py-1 font-mono">{c.phone_number}</td><td className="px-2 py-1">{c["customer_name"] || "—"}</td>
                            <td className="px-2 py-1 text-right"><span className={ok ? "text-success" : "text-muted-foreground"}>{ok ? "Queued" : "Skipped"}</span></td></tr>); })}
                      </tbody></table>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
          {res && <JsonPanel title="Response JSON" value={res.body} defaultOpen={false} />}
        </div>
      </main>

      <AlertDialog open={confirmStart} onOpenChange={setConfirmStart}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start this campaign?</AlertDialogTitle>
            <AlertDialogDescription>Starting begins dialing your contacts. The start, add-contacts and calling-hours endpoints for drafts weren't in the provided API docs, so this console can't start the draft yet — start it from your OmniDimension dashboard, or share those endpoint docs to wire this button up.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Close</AlertDialogCancel><AlertDialogAction asChild><a href="https://omnidim.io" target="_blank" rel="noreferrer">Open OmniDimension</a></AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
