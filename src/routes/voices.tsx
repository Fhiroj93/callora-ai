import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Eye, Loader2, Mic, Pencil, RefreshCw, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Field } from "@/components/dispatch/parts";
import { DropZone, SamplePlayer, StatusBadge, VoiceDetails } from "@/components/voices/parts";
import { createVoice, deleteVoice, getVoice, listVoices, regenerateSample, updateVoice } from "@/lib/voices.functions";
import { buildCloneBody, emptyClone, isBase64, isFinal, show, validateClone, voiceError, voiceList, voiceOf, type CloneForm, type Voice } from "@/lib/voices";

export const Route = createFileRoute("/voices")({
  head: () => ({
    meta: [
      { title: "Voice Cloning — OmniDimension Console" },
      { name: "description", content: "Clone voices from audio samples and manage cloned voices for OmniDimension agents." },
      { property: "og:title", content: "Voice Cloning — OmniDimension Console" },
      { property: "og:description", content: "Create and manage cloned voices for OmniDimension agents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VoicesPage,
});

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
const readB64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = () => rej(new Error("Could not read file")); r.readAsDataURL(f); });
const vid = (v: Voice) => (v.id ?? v.voice_id) as string | number | undefined;

function VoicesPage() {
  const [form, setForm] = useState<CloneForm>(emptyClone);
  const [file, setFile] = useState<File | null>(null);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState("");
  const [current, setCurrent] = useState<Voice | null>(null);
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [listErr, setListErr] = useState("");
  const [detail, setDetail] = useState<Voice | null>(null);
  const [editing, setEditing] = useState<Voice | null>(null);
  const [toDelete, setToDelete] = useState<Voice | null>(null);
  const [busy, setBusy] = useState<string>("");
  const fns = { create: useServerFn(createVoice), list: useServerFn(listVoices), get: useServerFn(getVoice), update: useServerFn(updateVoice), del: useServerFn(deleteVoice), regen: useServerFn(regenerateSample) };
  const errors = validateClone(form, file);
  const valid = Object.keys(errors).length === 0;
  const set = <K extends keyof CloneForm>(k: K, v: CloneForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const err = (k: string) => (touched ? errors[k] : undefined);

  const loadList = useCallback(async () => {
    setListErr("");
    const r = await fns.list().catch(() => null);
    if (!r) { setListErr("Could not reach OmniDimension."); setVoices([]); return; }
    const body = JSON.parse(r.body) as unknown;
    if (!r.ok) { setListErr(voiceError(r.httpStatus, body)); setVoices([]); return; }
    setVoices(voiceList(body));
  }, [fns.list]);
  useEffect(() => { void loadList(); }, [loadList]);

  // Poll the newly created voice until ready/failed.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const id = current ? vid(current) : undefined;
    if (!current || id === undefined || isFinal(current.status)) return;
    timer.current = setTimeout(async () => {
      const r = await fns.get({ data: { id } }).catch(() => null);
      if (r?.ok) {
        const v = { ...current, ...voiceOf(JSON.parse(r.body)) };
        setCurrent(v);
        if (isFinal(v.status)) { toast[v.status === "ready" ? "success" : "error"](`Voice ${v.status}`); void loadList(); }
      } else setCurrent({ ...current }); // retry on next tick
    }, 4000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [current, fns.get, loadList]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true); setSubmitErr("");
    if (!valid || !file) return;
    setSubmitting(true);
    try {
      const clip = await readB64(file);
      if (!isBase64(clip)) { setSubmitErr("The audio couldn't be encoded. Try a different file."); return; }
      const body = buildCloneBody(form, clip, file.name) as { name: string; clip: string; consent: true };
      const r = await fns.create({ data: { body, ...(form.idempotencyKey.trim() ? { idempotencyKey: form.idempotencyKey.trim() } : {}) } });
      const parsed = JSON.parse(r.body) as unknown;
      if (!r.ok) { setSubmitErr(voiceError(r.httpStatus, parsed)); return; }
      setCurrent({ status: "processing", ...voiceOf(parsed) });
      toast.success("Voice submitted — processing.");
    } catch { setSubmitErr("Something went wrong sending the voice. Please retry."); }
    finally { setSubmitting(false); }
  }

  async function act(label: string, fn: () => Promise<{ ok: boolean; httpStatus: number; body: string }>, okMsg: string) {
    setBusy(label);
    try {
      const r = await fn(); const b = JSON.parse(r.body) as unknown;
      if (!r.ok) { toast.error(voiceError(r.httpStatus, b)); return false; }
      toast.success(okMsg); void loadList(); return true;
    } catch { toast.error("Request failed"); return false; } finally { setBusy(""); }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Dispatch</Link>
        <h1 className="text-lg font-semibold">Voice cloning</h1>
      </header>
      <main className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Mic className="size-4" />Clone a voice</h2>
            <Field label="Voice name *" htmlFor="vname" error={err("name")}><Input id="vname" maxLength={100} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Front desk" /></Field>
            <Field label="Audio file *" error={err("file")}><DropZone file={file} onFile={(f) => { setFile(f); setTouched(true); }} error={err("file")} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Original filename" htmlFor="fname" hint="Optional — defaults to the file's name."><Input id="fname" value={form.filename} onChange={(e) => set("filename", e.target.value)} placeholder={file?.name ?? "sample.mp3"} /></Field>
              <Field label="Language code" htmlFor="lang" error={err("language")}><Input id="lang" value={form.language} onChange={(e) => set("language", e.target.value)} placeholder="en" /></Field>
              <Field label="Gender" htmlFor="gender" error={err("gender")}><select id="gender" className={sel} value={form.gender} onChange={(e) => set("gender", e.target.value)}><option value="female">female</option><option value="male">male</option></select></Field>
              <Field label="Idempotency key" htmlFor="idem" hint="Optional. Same key + same body returns the first clone; same key + different body is a conflict.">
                <div className="flex gap-1"><Input id="idem" value={form.idempotencyKey} onChange={(e) => set("idempotencyKey", e.target.value)} className="font-mono text-xs" />
                  <Button type="button" variant="outline" size="sm" onClick={() => set("idempotencyKey", crypto.randomUUID())}>New</Button></div>
              </Field>
            </div>
            <Field label="Description" htmlFor="desc"><Textarea id="desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
            <div>
              <label className="flex items-start gap-2 text-sm"><Checkbox checked={form.consent} onCheckedChange={(v) => set("consent", v === true)} aria-label="Consent" className="mt-0.5" />
                I confirm I have the right and the speaker's permission to clone this voice.</label>
              {err("consent") && <p className="mt-1 text-xs text-destructive">{err("consent")}</p>}
            </div>
            {submitErr && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{submitErr}</p>}
            <Button type="submit" disabled={!valid || submitting} className="gap-2">{submitting ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}{submitting ? "Uploading…" : submitErr ? "Retry" : "Clone voice"}</Button>
          </form>

          {current && (
            <section className="rounded-lg border bg-card p-4 sm:p-5">
              <h2 className="mb-3 font-semibold">New voice</h2>
              {!isFinal(current.status) && <div className="mb-3 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full w-1/3 animate-pulse rounded bg-primary" /></div>}
              <VoiceDetails v={current} />
            </section>
          )}
        </div>

        <section className="rounded-lg border bg-card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Cloned voices</h2>
            <Button variant="ghost" size="sm" className="gap-1" onClick={() => { setVoices(null); void loadList(); }}><RefreshCw className="size-4" />Refresh</Button></div>
          {listErr ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">{listErr}
              <Button size="sm" variant="outline" onClick={() => { setVoices(null); void loadList(); }}>Retry</Button></div>
          ) : voices === null ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            : voices.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No cloned voices yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b text-muted-foreground"><tr>{["Name", "Gender", "Language", "Status", "Created", "Ready", "Provider voice ID", "Sample", ""].map((h) => <th key={h} scope="col" className="px-2 py-2 font-medium">{h}</th>)}</tr></thead>
                <tbody>{voices.map((v, i) => {
                  const id = vid(v); const processing = v.status === "processing";
                  return (
                    <tr key={String(id ?? i)} className="border-b">
                      <td className="px-2 py-2 font-medium">{show(v.name)}</td><td className="px-2">{show(v.gender)}</td><td className="px-2">{show(v.language)}</td>
                      <td className="px-2"><StatusBadge s={v.status} /></td><td className="px-2 font-mono">{show(v.created_at)}</td><td className="px-2 font-mono">{show(v.ready_at)}</td>
                      <td className="max-w-[160px] truncate px-2 font-mono">{show(v.provider_voice_id)}</td><td className="px-2"><SamplePlayer url={v.sample_url} /></td>
                      <td className="whitespace-nowrap px-2 text-right">
                        <Button variant="ghost" size="icon" aria-label={`View ${show(v.name)}`} onClick={() => setDetail(v)}><Eye className="size-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Regenerate sample for ${show(v.name)}`} disabled={v.status !== "ready" || id === undefined || busy === `regen-${id}`}
                          onClick={() => id !== undefined && act(`regen-${id}`, () => fns.regen({ data: { id } }), "Sample regeneration requested.")}><RefreshCw className="size-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Edit ${show(v.name)}`} disabled={id === undefined} onClick={() => setEditing({ ...v })}><Pencil className="size-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Delete ${show(v.name)}`} disabled={processing || id === undefined} title={processing ? "Can't delete while processing" : undefined} onClick={() => setToDelete(v)}><Trash2 className="size-4" /></Button>
                      </td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent><DialogHeader><DialogTitle>{show(detail?.name)}</DialogTitle></DialogHeader>{detail && <VoiceDetails v={detail} />}</DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit voice</DialogTitle></DialogHeader>
          {editing && <div className="space-y-3">
            <Field label="Name" htmlFor="ename" error={!editing.name?.trim() ? "Name is required." : undefined}><Input id="ename" maxLength={100} value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Description" htmlFor="edesc"><Textarea id="edesc" rows={2} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <Field label="Gender" htmlFor="egender"><select id="egender" className={sel} value={editing.gender ?? "female"} onChange={(e) => setEditing({ ...editing, gender: e.target.value })}><option>female</option><option>male</option></select></Field>
          </div>}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={!editing?.name?.trim() || busy === "edit"} onClick={async () => {
              if (!editing) return; const id = vid(editing); if (id === undefined) return;
              const g = editing.gender === "male" ? "male" : "female";
              const ok = await act("edit", () => fns.update({ data: { id, name: editing.name!.trim(), description: editing.description ?? "", gender: g } }), "Voice updated.");
              if (ok) setEditing(null);
            }}>{busy === "edit" && <Loader2 className="size-4 animate-spin" />}Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete “{show(toDelete?.name)}”?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the cloned voice. Agents using it will need a new voice.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const id = toDelete ? vid(toDelete) : undefined; if (id !== undefined) void act("del", () => fns.del({ data: { id } }), "Voice deleted."); setToDelete(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
