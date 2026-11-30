import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileAudio, Loader2, Play, RefreshCw, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchSample } from "@/lib/voices.functions";
import { ALLOWED_EXT, fmtSize, show, type Voice } from "@/lib/voices";
import { cn } from "@/lib/utils";

export function DropZone({ file, onFile, error }: { file: File | null; onFile: (f: File | null) => void; error?: string | undefined }) {
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  if (file) return (
    <div className="flex items-center gap-3 rounded-md border p-3">
      <FileAudio className="size-5 text-primary" />
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{file.name}</p><p className="text-xs text-muted-foreground">{fmtSize(file.size)} · {file.type || "unknown type"}</p></div>
      <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}>Replace</Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Remove file" onClick={() => onFile(null)}><X className="size-4" /></Button>
      <input ref={ref} type="file" accept=".mp3,.wav,.webm,audio/*" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
    </div>
  );
  return (
    <div>
      <button type="button" onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0] ?? null); }}
        className={cn("flex w-full flex-col items-center gap-2 rounded-md border-2 border-dashed p-6 text-sm text-muted-foreground transition-colors", over ? "border-primary bg-accent" : "hover:bg-accent", error && "border-destructive")}>
        <Upload className="size-6" />Drag an audio file here, or click to choose
        <span className="text-xs">{ALLOWED_EXT.join(", ").toUpperCase()} · 1 KB – 25 MB</span>
      </button>
      <input ref={ref} type="file" accept=".mp3,.wav,.webm,audio/*" className="sr-only" aria-label="Audio file" onChange={(e) => { onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
    </div>
  );
}

export function StatusBadge({ s }: { s: unknown }) {
  const v = show(s);
  const tone = v === "ready" ? "bg-success text-primary-foreground" : v === "failed" ? "bg-destructive text-destructive-foreground" : v === "processing" ? "bg-warning text-foreground" : "";
  return <Badge variant={tone ? "default" : "outline"} className={cn("gap-1 font-mono text-xs", tone)}>{v === "processing" && <Loader2 className="size-3 animate-spin" />}{v}</Badge>;
}

/** Protected omnidim.io samples are fetched through the server; other URLs play directly. */
export function SamplePlayer({ url }: { url?: string | undefined }) {
  const get = useServerFn(fetchSample);
  const [src, setSrc] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  if (!url) return <span className="text-muted-foreground">—</span>;
  const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
  const protectedUrl = host === "omnidim.io" || host.endsWith(".omnidim.io");
  if (!protectedUrl) return <audio controls preload="none" src={url} className="h-8 w-full max-w-xs" />;
  if (src) return <audio controls autoPlay src={src} className="h-8 w-full max-w-xs" />;
  return (
    <Button type="button" variant="outline" size="sm" className="gap-1" disabled={state === "loading"}
      onClick={async () => { setState("loading"); const r = await get({ data: { url } }).catch(() => null); if (r?.ok) setSrc(r.dataUrl); else setState("error"); }}>
      {state === "loading" ? <Loader2 className="size-3.5 animate-spin" /> : state === "error" ? <RefreshCw className="size-3.5" /> : <Play className="size-3.5" />}
      {state === "error" ? "Couldn't load — retry" : "Play sample"}
    </Button>
  );
}

export function VoiceDetails({ v }: { v: Voice }) {
  const rows: [string, unknown][] = [["ID", v.id], ["Name", v.name], ["Description", v.description], ["Language", v.language], ["Gender", v.gender],
    ["Provider voice ID", v.provider_voice_id ?? v.voice_id], ["Created", v.created_at], ["Ready", v.ready_at]];
  return (
    <div className="space-y-3 text-sm">
      <StatusBadge s={v.status} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-xs">
        {rows.map(([k, x]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{show(x)}</dd></div>)}
        <dt className="text-muted-foreground">Sample</dt><dd><SamplePlayer url={v.sample_url} /></dd>
      </dl>
      {v.status === "failed" && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-xs">{show(v.error_message ?? v.error)}</p>}
      {v.status === "ready" && <p className="rounded-md bg-accent p-2 text-xs text-accent-foreground">Use the provider voice ID in an agent's voice settings with <code>voice.provider: cartesia</code>.</p>}
    </div>
  );
}
