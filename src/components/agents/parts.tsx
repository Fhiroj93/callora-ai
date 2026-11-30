import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center justify-between gap-3 text-sm">{label}<Switch checked={checked} onCheckedChange={onChange} aria-label={label} /></label>;
}

export function Card({ title, desc, on, onToggle, error, children }: { title: string; desc?: ReactNode; on?: boolean; onToggle?: (v: boolean) => void; error?: string | undefined; children?: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="font-semibold">{title}</h3>{desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}</div>
        {onToggle && <Switch checked={!!on} onCheckedChange={onToggle} aria-label={`Configure ${title}`} />}
      </div>
      {(on ?? true) && children && <div className="mt-4 space-y-4">{children}</div>}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </section>
  );
}

/** Generic reorderable list. */
export function ReorderList<T>({ items, onChange, render, blank, addLabel }: { items: T[]; onChange: (v: T[]) => void; render: (item: T, update: (p: Partial<T>) => void, i: number) => ReactNode; blank: () => T; addLabel: string }) {
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= items.length) return; const n = [...items]; [n[i], n[j]] = [n[j]!, n[i]!]; onChange(n); };
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-md border p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs text-muted-foreground">#{i + 1}</span>
            <div className="flex">
              <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </div>
          </div>
          {render(it, (p) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x))), i)}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => onChange([...items, blank()])}><Plus className="size-3.5" />{addLabel}</Button>
    </div>
  );
}
