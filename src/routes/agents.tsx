import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Bot, ChevronLeft, ChevronRight, Info, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Field, JsonPanel, PairEditor, TagInput } from "@/components/dispatch/parts";
import { Card, ReorderList, Toggle } from "@/components/agents/parts";
import { createAgent, listProviders } from "@/lib/agents.functions";
import { listVoices } from "@/lib/voices.functions";
import { voiceList, type Voice } from "@/lib/voices";
import { friendlyError } from "@/lib/calllogs";
import { AGENT_CREATE_URL, BG_TRACKS, buildAgentBody, providerNames, warningField, WEB_PROVIDERS, type CreateResult, type Providers, emptyAgent, exampleAgent, KNOWN_LANGUAGES, POST_ACTION_LABEL, POST_ACTIONS, validateAgent, type AgentForm, type Section, type Transfer } from "@/lib/agents";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agents")({
  head: () => ({
    meta: [
      { title: "Create AI Agent — OmniDimension Console" },
      { name: "description", content: "Build OmniDimension voice agents step by step: prompt, voice, model, transcriber, transfers and post-call actions." },
      { property: "og:title", content: "Create AI Agent — OmniDimension Console" },
      { property: "og:description", content: "Step-by-step OmniDimension voice agent builder." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgentsPage,
});

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
const STEPS = ["Basics", "Prompt", "Voice & model", "Speech-to-text", "Languages & search", "Call flow", "Post-call", "Audio & voicemail", "Review"] as const;
const STEP_KEYS: string[][] = [["name", "timezone", "user_id", "call_type"], ["sections", "vars"], ["voice", "model", "temperature"], ["stt"], ["languages", "web"], ["transfers", "end"], POST_ACTIONS.map((k) => `post_${k}`), ["bg", "vm"], []];

function AgentsPage() {
  const [f, setF] = useState<AgentForm>(emptyAgent);
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; httpStatus: number; body: unknown } | null>(null);
  const [cloned, setCloned] = useState<Voice[]>([]);
  const send = useServerFn(createAgent);
  const getVoices = useServerFn(listVoices);
  const getProviders = useServerFn(listProviders);
  const [prov, setProv] = useState<Providers | null>(null);
  useEffect(() => { getProviders().then((r) => r.ok && setProv({ llm: providerNames(JSON.parse(r.llms), "llms"), stt: providerNames(JSON.parse(r.stt), "stt"), tts: providerNames(JSON.parse(r.tts), "tts") })).catch(() => {}); }, [getProviders]);
  useEffect(() => { getVoices().then((r) => r.ok && setCloned(voiceList(JSON.parse(r.body)).filter((v) => v.status === "ready"))).catch(() => {}); }, [getVoices]);

  const set = <K extends keyof AgentForm>(k: K, v: AgentForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const setStt = (p: Partial<AgentForm["stt"]>) => setF((x) => ({ ...x, stt: { ...x.stt, ...p } }));
  const errors = validateAgent(f, prov ?? undefined);
  const err = (k: string) => (touched ? errors[k] : undefined);
  const body = useMemo(() => buildAgentBody(f), [f]);
  const stepHasErr = (i: number) => touched && STEP_KEYS[i]!.some((k) => errors[k]);

  async function submit() {
    setTouched(true);
    if (Object.keys(errors).length) { const i = STEP_KEYS.findIndex((ks) => ks.some((k) => errors[k])); if (i >= 0) setStep(i); toast.error("Please fix the highlighted fields."); return; }
    setLoading(true);
    // New attempt = new key; a retry after a failure/timeout keeps the same key so no duplicate agent is created.
    const idem = f.idempotencyKey.trim() || crypto.randomUUID();
    set("idempotencyKey", idem);
    try {
      const r = await send({ data: { body: body as { name: string; context_breakdown: Section[] }, idempotencyKey: idem } });
      const parsed = JSON.parse(r.body) as unknown;
      setResult({ ok: r.ok, httpStatus: r.httpStatus, body: parsed });
      if (r.ok) { toast.success("Agent created."); set("idempotencyKey", ""); }
      else if (r.httpStatus === 409) { toast.error("This idempotency key was used with a different request — generate a new key."); set("idempotencyKey", ""); }
      else toast.error(friendlyError(r.httpStatus, parsed));
    } catch { setResult({ ok: false, httpStatus: 0, body: { error: "Request failed — retry uses the same idempotency key." } }); }
    finally { setLoading(false); }
  }

  const rb = (result?.body ?? {}) as CreateResult;
  const errText = (b: CreateResult, status: number) => status === 409 ? (b.error_description ?? "This idempotency key was already used with a different request. Use a new key.") : (b.error_description ?? friendlyError(status, b));

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Dispatch</Link>
        <h1 className="text-lg font-semibold">Create AI agent</h1>
        <Button variant="outline" size="sm" className="ml-auto gap-1" onClick={() => { setF(exampleAgent()); setTouched(false); }}><Sparkles className="size-3.5" />Example data</Button>
      </header>

      <div className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[13rem_minmax(0,1fr)_minmax(0,0.75fr)]">
        <nav aria-label="Builder steps" className="flex gap-1 overflow-x-auto xl:flex-col">
          {STEPS.map((s, i) => (
            <button key={s} type="button" onClick={() => setStep(i)} aria-current={step === i ? "step" : undefined}
              className={cn("flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm", step === i ? "bg-primary text-primary-foreground" : "hover:bg-accent", stepHasErr(i) && step !== i && "text-destructive")}>
              <span className="font-mono text-xs opacity-70">{i + 1}</span>{s}{stepHasErr(i) && " •"}
            </button>
          ))}
        </nav>

        <div className="space-y-4">
          {step === 0 && <Card title="Basic information">
            <Field label="Agent name *" htmlFor="aname" error={err("name")}><Input id="aname" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Customer Support Agent" /></Field>
            <Field label="Welcome message" htmlFor="wm" hint="Use {{variable_name}} to insert dynamic variables."><Textarea id="wm" rows={2} value={f.welcome_message} onChange={(e) => set("welcome_message", e.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Toggle label="Dynamic welcome" checked={f.welcome_dynamic} onChange={(v) => set("welcome_dynamic", v)} />
              <Toggle label="Interrupt welcome" checked={f.welcome_interrupt} onChange={(v) => set("welcome_interrupt", v)} />
              <Toggle label="Allow interruptions" checked={f.allow_interruptions} onChange={(v) => set("allow_interruptions", v)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Call type" htmlFor="ct" error={err("call_type")}><select id="ct" className={sel} value={f.call_type} onChange={(e) => set("call_type", e.target.value)}><option>Incoming</option><option>Outgoing</option></select></Field>
              <Field label="Timezone" htmlFor="tz" error={err("timezone")}><Input id="tz" value={f.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="Asia/Kolkata" /></Field>
              <Field label="Reseller user_id" htmlFor="uid" error={err("user_id")}><Input id="uid" inputMode="numeric" value={f.user_id} onChange={(e) => set("user_id", e.target.value)} /></Field>
            </div>
          </Card>}

          {step === 1 && <>
            <Card title="Prompt sections *" desc="Sending these replaces the agent's entire prompt-section list. Enabled sections are used in order." error={err("sections")}>
              <ReorderList<Section> items={f.sections} onChange={(v) => set("sections", v)} addLabel="Add section" blank={() => ({ title: "", body: "", is_enabled: true })}
                render={(s, up, i) => <div className="space-y-2">
                  <div className="flex items-center gap-2"><Input aria-label={`Section ${i + 1} title`} value={s.title} onChange={(e) => up({ title: e.target.value })} placeholder="Title" /><Toggle label="Enabled" checked={s.is_enabled} onChange={(v) => up({ is_enabled: v })} /></div>
                  <Textarea aria-label={`Section ${i + 1} body`} rows={4} value={s.body} onChange={(e) => up({ body: e.target.value })} placeholder="Instructions for the agent…" />
                </div>} />
            </Card>
            <Card title="Dynamic variables" desc={<>Reference in the prompt or welcome message as <code>{"{{variable_name}}"}</code>.</>} error={err("vars")}>
              <PairEditor rows={f.vars} onChange={(v) => set("vars", v)} fields={[{ name: "key", placeholder: "customer_name" }, { name: "value", placeholder: "Jane Doe" }]} addLabel="Add variable" />
            </Card>
          </>}

          {step === 2 && <>
            <Card title="Voice" desc="Off = organization default voice. For a cloned voice use provider cartesia and its provider voice ID." on={f.voiceOn} onToggle={(v) => set("voiceOn", v)} error={err("voice")}>
              {cloned.length > 0 && <Field label="Use a cloned voice" htmlFor="cv"><select id="cv" className={sel} value="" onChange={(e) => { const v = cloned.find((c) => String(c.provider_voice_id ?? c.voice_id ?? c.id) === e.target.value); if (v) setF((x) => ({ ...x, voice_provider: "cartesia", voice_id: e.target.value })); }}>
                <option value="">Pick from your cloned voices…</option>{cloned.map((c, i) => <option key={i} value={String(c.provider_voice_id ?? c.voice_id ?? c.id)}>{c.name} ({c.language})</option>)}</select></Field>}
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Provider *" htmlFor="vp"><select id="vp" className={sel} value={f.voice_provider} onChange={(e) => set("voice_provider", e.target.value)}><option value="">{prov ? "Choose…" : "Loading…"}</option>{(prov?.tts ?? []).map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label="Voice ID *" htmlFor="vid"><Input id="vid" value={f.voice_id} onChange={(e) => set("voice_id", e.target.value)} className="font-mono text-xs" /></Field>
                <Field label="Speech speed (0.5–2)" htmlFor="vs"><Input id="vs" inputMode="decimal" value={f.voice_speed} onChange={(e) => set("voice_speed", e.target.value)} placeholder="1.0" /></Field>
              </div>
            </Card>
            <Card title="Language model" desc="Off = organization default model. Only models your organization can use are listed." on={f.modelOn} onToggle={(v) => set("modelOn", v)} error={err("model")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Model" htmlFor="mn"><select id="mn" className={sel} value={f.model} onChange={(e) => set("model", e.target.value)}><option value="">{prov ? "Choose…" : "Loading…"}</option>{(prov?.llm ?? []).map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label={`Temperature: ${f.temperature}`} htmlFor="temp" error={err("temperature")}><input id="temp" type="range" min={0} max={1} step={0.1} value={f.temperature} onChange={(e) => set("temperature", e.target.value)} className="w-full accent-primary" /></Field>
              </div>
            </Card>
          </>}

          {step === 3 && <Card title="Speech-to-text" desc="Off = organization default transcriber." on={f.sttOn} onToggle={(v) => set("sttOn", v)} error={err("stt")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Provider *" htmlFor="sp"><select id="sp" className={sel} value={f.stt.provider} onChange={(e) => setStt({ provider: e.target.value })}><option value="">{prov ? "Choose…" : "Loading…"}</option>{(prov?.stt ?? []).map((p) => <option key={p}>{p}</option>)}</select></Field>
              <Field label="Model" htmlFor="sm" hint="The provider list doesn't include model choices — leave empty for the provider default."><Input id="sm" value={f.stt.model} onChange={(e) => setStt({ model: e.target.value })} /></Field>
              <Field label="Language" htmlFor="sl" hint="Not listed by the API — leave empty for the default."><Input id="sl" value={f.stt.language} onChange={(e) => setStt({ language: e.target.value })} /></Field>
              <Field label="Silence timeout (ms)" htmlFor="st"><Input id="st" inputMode="numeric" value={f.stt.silence_timeout_ms} onChange={(e) => setStt({ silence_timeout_ms: e.target.value })} /></Field>
              <Field label="Interruption min words" htmlFor="imw"><Input id="imw" inputMode="numeric" value={f.stt.interruption_min_words} onChange={(e) => setStt({ interruption_min_words: e.target.value })} /></Field>
              <Field label="Max call duration (s)" htmlFor="mcd"><Input id="mcd" inputMode="numeric" value={f.stt.max_call_duration} onChange={(e) => setStt({ max_call_duration: e.target.value })} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle label="Noise reduction" checked={f.stt.noise_reduction} onChange={(v) => setStt({ noise_reduction: v })} />
              {f.stt.noise_reduction && <select aria-label="Noise reduction mode" className={sel} value={f.stt.noise_mode} onChange={(e) => setStt({ noise_mode: e.target.value })}><option>standard</option><option>advanced</option></select>}
            </div>
            <Field label="First ideal message" htmlFor="fi"><Input id="fi" value={f.stt.first_ideal} onChange={(e) => setStt({ first_ideal: e.target.value })} placeholder="Are you still there?" /></Field>
            <Toggle label="First ideal message dynamic" checked={f.stt.first_ideal_dynamic} onChange={(v) => setStt({ first_ideal_dynamic: v })} />
            <Field label="Second ideal message" htmlFor="si"><Input id="si" value={f.stt.second_ideal} onChange={(e) => setStt({ second_ideal: e.target.value })} /></Field>
            <Toggle label="Second ideal message dynamic" checked={f.stt.second_ideal_dynamic} onChange={(v) => setStt({ second_ideal_dynamic: v })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle label="Numerals" checked={f.stt.numerals} onChange={(v) => setStt({ numerals: v })} />
              <Toggle label="Punctuation" checked={f.stt.punctuation} onChange={(v) => setStt({ punctuation: v })} />
              <Toggle label="Smart formatting" checked={f.stt.smart_format} onChange={(v) => setStt({ smart_format: v })} />
              <Toggle label="Speaker diarization" checked={f.stt.diarize} onChange={(v) => setStt({ diarize: v })} />
            </div>
          </Card>}

          {step === 4 && <>
            <Card title="Languages" desc="Display names exactly as in the OmniDimension language picker, e.g. English, Hindi." error={err("languages")}>
              <TagInput value={f.languages} onChange={(v) => set("languages", v)} parse={(s) => s.split(/[|,]/).map((x) => x.trim()).filter(Boolean)} />
              <div className="flex flex-wrap gap-1">{KNOWN_LANGUAGES.filter((l) => !f.languages.includes(l)).slice(0, 14).map((l) =>
                <button key={l} type="button" className="rounded-full border px-2 py-0.5 text-xs hover:bg-accent" onClick={() => set("languages", [...f.languages, l])}>+ {l}</button>)}</div>
            </Card>
            <Card title="Web search" on={f.webOn} onToggle={(v) => set("webOn", v)} error={err("web")}>
              <Field label="Provider" htmlFor="wp"><select id="wp" className={sel} value={f.web_provider} onChange={(e) => set("web_provider", e.target.value)}><option value="">Choose…</option>{WEB_PROVIDERS.map((p) => <option key={p}>{p}</option>)}</select></Field>
            </Card>
          </>}

          {step === 5 && <>
            <Card title="Call transfer" desc="The first matching condition wins — reorder to set priority." on={f.transferOn} onToggle={(v) => set("transferOn", v)} error={err("transfers")}>
              <ReorderList<Transfer> items={f.transfers} onChange={(v) => set("transfers", v)} addLabel="Add transfer option" blank={() => ({ number: "", type: "static", backup_numbers: "", condition: "", message: "" })}
                render={(t, up) => <div className="grid gap-2">
                  <div className="grid grid-cols-[1fr_8rem] gap-2">
                    <Input aria-label="Transfer number" value={t.number} onChange={(e) => up({ number: e.target.value })} placeholder="+15551234567" className="font-mono text-xs" />
                    <select aria-label="Number type" className={sel} value={t.type} onChange={(e) => up({ type: e.target.value })}><option>static</option><option>dynamic</option></select>
                  </div>
                  <Input aria-label="Backup numbers" value={t.backup_numbers} onChange={(e) => up({ backup_numbers: e.target.value })} placeholder="Backup numbers (optional, comma-separated)" className="font-mono text-xs" />
                  <Input aria-label="Transfer condition" value={t.condition} onChange={(e) => up({ condition: e.target.value })} placeholder="When the caller asks for a human" />
                  <Input aria-label="Transfer message" value={t.message} onChange={(e) => up({ message: e.target.value })} placeholder="Connecting you to a specialist now." />
                </div>} />
            </Card>
            <Card title="Automatic call ending" on={f.endOn} onToggle={(v) => set("endOn", v)} error={err("end")}>
              <Field label="Condition" htmlFor="ec"><Input id="ec" value={f.end_condition} onChange={(e) => set("end_condition", e.target.value)} placeholder="When the customer says goodbye" /></Field>
              <Field label="Message type" htmlFor="et" hint={f.end_type === "static" ? "Spoken verbatim." : "Used to generate a closing line."}><select id="et" className={sel} value={f.end_type} onChange={(e) => set("end_type", e.target.value)}><option>static</option><option>prompt</option></select></Field>
              {f.end_type === "static" ? <Field label="Closing message" htmlFor="em"><Input id="em" value={f.end_message} onChange={(e) => set("end_message", e.target.value)} /></Field>
                : <Field label="Message prompt" htmlFor="ep"><Textarea id="ep" rows={2} value={f.end_prompt} onChange={(e) => set("end_prompt", e.target.value)} /></Field>}
            </Card>
          </>}

          {step === 6 && POST_ACTIONS.map((k) => (
            <Card key={k} title={POST_ACTION_LABEL[k]!} on={f.post[k]!.enabled} onToggle={(v) => set("post", { ...f.post, [k]: { ...f.post[k]!, enabled: v } })} error={err(`post_${k}`)}
              desc="Disabled actions are left out of the request.">
              <Field label="Configuration (JSON)"><Textarea rows={4} className="font-mono text-xs" value={f.post[k]!.config} onChange={(e) => set("post", { ...f.post, [k]: { ...f.post[k]!, config: e.target.value } })} /></Field>
            </Card>
          ))}

          {step === 7 && <>
            <Card title="Background track" on={f.bgOn} onToggle={(v) => set("bgOn", v)} error={err("bg")}>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Track" htmlFor="bgn"><select id="bgn" className={sel} value={f.bg_name} onChange={(e) => set("bg_name", e.target.value)}>{BG_TRACKS.map((t) => <option key={t}>{t}</option>)}</select></Field>
                <Field label={`Volume: ${f.bg_volume}`} htmlFor="bgv"><input id="bgv" type="range" min={0} max={1} step={0.05} value={f.bg_volume} onChange={(e) => set("bg_volume", e.target.value)} className="w-full accent-primary" /></Field>
                <Field label={`TTS volume reduction: ${f.bg_tts_reduction}`} htmlFor="bgt"><input id="bgt" type="range" min={0} max={1} step={0.05} value={f.bg_tts_reduction} onChange={(e) => set("bg_tts_reduction", e.target.value)} className="w-full accent-primary" /></Field>
              </div>
            </Card>
            <Card title="Initial ringing sound"><Toggle label="Play ringing before the agent answers" checked={f.ringing} onChange={(v) => set("ringing", v)} /></Card>
            <Card title="Voicemail (outbound)" on={f.vmOn} onToggle={(v) => set("vmOn", v)} error={err("vm")}
              desc={<span className="flex items-start gap-1"><Info className="mt-0.5 size-3.5 shrink-0" />Voicemail detection must be enabled for your organization (by OmniDimension support) before this setting can be used.</span>}>
              <Field label="Voicemail message" htmlFor="vm"><Textarea id="vm" rows={2} value={f.vm_message} onChange={(e) => set("vm_message", e.target.value)} placeholder="Please call us back when you have a moment." /></Field>
            </Card>
          </>}

          {step === 8 && <Card title="Review & create">
            <Field label="Idempotency key" htmlFor="ik" hint="Optional. If a request times out, retrying reuses this key so the agent isn't created twice. One is generated automatically if empty.">
              <div className="flex gap-1"><Input id="ik" value={f.idempotencyKey} onChange={(e) => set("idempotencyKey", e.target.value)} className="font-mono text-xs" /><Button type="button" variant="outline" size="sm" onClick={() => set("idempotencyKey", crypto.randomUUID())}>New</Button></div>
            </Field>
            {touched && Object.keys(errors).length > 0 && <ul className="list-inside list-disc text-xs text-destructive">{Object.values(errors).map((m, i) => <li key={i}>{m}</li>)}</ul>}
            {loading && <p className="text-xs text-muted-foreground">Creating… if this times out, Retry reuses the same key so no duplicate is made.</p>}
            <Button onClick={submit} disabled={loading} className="gap-2">{loading ? <Loader2 className="size-4 animate-spin" /> : <Bot className="size-4" />}{result && !result.ok ? "Retry" : "Create agent"}</Button>
            {result && <div className={cn("rounded-md border p-3 text-sm", result.ok ? "border-success/50 bg-success/10" : "border-destructive/50 bg-destructive/10")} role={result.ok ? "status" : "alert"}>
              {result.ok ? <div className="space-y-2">
                <p className="font-semibold">Agent created</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
                  <dt className="text-muted-foreground">Agent ID</dt><dd><Badge variant="outline" className="font-mono">{rb.id ?? "—"}</Badge></dd>
                  <dt className="text-muted-foreground">Name</dt><dd>{rb.name ?? "—"}</dd>
                  <dt className="text-muted-foreground">Status</dt><dd>{rb.status ?? "—"}</dd>
                </dl>
                {rb.warnings && rb.warnings.length > 0 && <div className="rounded-md border border-warning/50 bg-warning/10 p-2 text-xs">
                  <p className="font-medium">Some settings were NOT saved as sent — fix and send again:</p>
                  <ul className="mt-1 space-y-1">{rb.warnings.map((w, i) => <li key={i}><code className="font-mono">{warningField(w)}</code>: {w}</li>)}</ul>
                </div>}
                <p className="text-xs text-muted-foreground">Use this agent ID in Dispatch call.</p>
              </div> : errText(rb, result.httpStatus)}
            </div>}
          </Card>}

          <div className="flex justify-between">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)} className="gap-1"><ChevronLeft className="size-4" />Back</Button>
            {step < STEPS.length - 1 && <Button onClick={() => { setTouched(true); if (STEP_KEYS[step]!.some((k) => errors[k])) { toast.error("Fix this step before continuing."); return; } setStep(step + 1); }} className="gap-1">Save &amp; continue<ChevronRight className="size-4" /></Button>}
          </div>
        </div>

        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <JsonPanel title="Request JSON" value={body} subtitle={<span><b className="text-primary">POST</b> {AGENT_CREATE_URL}</span>} />
          {result && <JsonPanel title="Response JSON" value={result.body} defaultOpen={false} />}
        </div>
      </div>
    </div>
  );
}
