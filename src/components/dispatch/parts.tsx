import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Copy, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs"
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); toast.success("Copied"); setTimeout(() => setDone(false), 1200); }}>
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{label}
    </Button>
  );
}

function highlight(json: string) {
  const esc = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/("(\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(\.\d+)?([eE][+-]?\d+)?)/g, (m) => {
    let c = "text-code-number";
    if (m.startsWith('"')) c = m.endsWith(":") ? "text-code-key" : "text-code-string";
    else if (/true|false|null/.test(m)) c = "text-code-literal";
    return `<span class="${c}">${m}</span>`;
  });
}

export function JsonPanel({ title, value, subtitle, defaultOpen = true }: { title: string; value: unknown; subtitle?: ReactNode; defaultOpen?: boolean }) {
  const text = JSON.stringify(value, null, 2);
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <CollapsibleTrigger className="flex items-center gap-2 text-sm font-semibold">
          <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} />{title}
        </CollapsibleTrigger>
        <CopyButton text={text} />
      </div>
      <CollapsibleContent>
        {subtitle && <div className="border-b bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">{subtitle}</div>}
        <pre className="max-h-[420px] overflow-auto bg-code-bg p-3 font-mono text-xs leading-relaxed text-code-fg"
          dangerouslySetInnerHTML={{ __html: highlight(text) }} />
      </CollapsibleContent>
    </Collapsible>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string | undefined; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function PairEditor<T extends Record<string, string>>({ rows, onChange, fields, addLabel }: {
  rows: T[]; onChange: (r: T[]) => void; fields: { name: keyof T & string; placeholder: string }[]; addLabel: string;
}) {
  const blank = Object.fromEntries(fields.map((f) => [f.name, ""])) as T;
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          {fields.map((f) => (
            <Input key={f.name} value={r[f.name]} placeholder={f.placeholder} className="font-mono text-xs"
              onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [f.name]: e.target.value } : x)))} />
          ))}
          <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => onChange([...rows, { ...blank }])}>
        <Plus className="size-3.5" />{addLabel}
      </Button>
    </div>
  );
}

export function ChipToggle({ options, value, onChange }: { options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button type="button" key={o} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cn("rounded-full border px-2.5 py-1 font-mono text-xs transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-accent")}>
            {o}
          </button>
        );
      })}
    </div>
  );
}

export function TagInput({ value, onChange, parse }: { value: string[]; onChange: (v: string[]) => void; parse: (s: string) => string[] }) {
  const [draft, setDraft] = useState("");
  const commit = () => { const add = parse(draft); if (add.length) onChange([...value, ...add.filter((a) => !value.includes(a))]); setDraft(""); };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5">
      {value.map((t, i) => (
        <span key={t} className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs", i === 0 ? "bg-primary text-primary-foreground" : "bg-secondary")}>
          {t}<button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}><X className="size-3" /></button>
        </span>
      ))}
      <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(); } }}
        placeholder={value.length ? "" : "Hindi|English — press Enter"} className="min-w-32 flex-1 bg-transparent text-sm outline-none" />
    </div>
  );
}
