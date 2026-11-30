import { useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { matches, OPERATORS, parseContacts, PHONE_RE, type Condition, type Contact } from "@/lib/campaigns";
import { cn } from "@/lib/utils";

export const selCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

export function ContactsEditor({ columns, contacts, conditions, onChange }: {
  columns: string[]; contacts: Contact[]; conditions: Condition[]; onChange: (cols: string[], rows: Contact[]) => void;
}) {
  const [newCol, setNewCol] = useState("");
  const [paste, setPaste] = useState("");
  const [pasteErr, setPasteErr] = useState("");
  const blank = () => Object.fromEntries(columns.map((c) => [c, ""])) as Contact;
  const addCol = () => {
    const c = newCol.trim().replace(/\s+/g, "_");
    if (c && !columns.includes(c)) onChange([...columns, c], contacts.map((r) => ({ ...r, [c]: "" })));
    setNewCol("");
  };
  const doImport = (text = paste) => {
    const r = parseContacts(text.replace(/^\uFEFF/, ""));
    if (r.error) { setPasteErr(r.error); return; }
    const cols = [...columns, ...r.columns.filter((c) => !columns.includes(c))];
    const existing = contacts.filter((c) => Object.values(c).some((v) => v.trim()));
    onChange(cols, [...existing, ...r.contacts].map((c) => ({ ...Object.fromEntries(cols.map((k) => [k, ""])), ...c }) as Contact));
    setPaste(""); setPasteErr("");
  };
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[560px] text-xs">
          <thead className="border-b bg-muted text-muted-foreground">
            <tr>
              <th scope="col" className="w-8 px-2 py-2">#</th>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-2 py-2 text-left font-mono font-medium">
                  <span className="inline-flex items-center gap-1">{c}{c === "phone_number" ? " *" : (
                    <button type="button" aria-label={`Remove column ${c}`} onClick={() => onChange(columns.filter((x) => x !== c), contacts.map(({ [c]: _drop, ...rest }) => rest as Contact))}><Trash2 className="size-3" /></button>
                  )}</span>
                </th>
              ))}
              {conditions.length > 0 && <th scope="col" className="px-2 py-2 text-left">Filter</th>}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {contacts.map((r, i) => {
              const badPhone = r.phone_number.trim() !== "" && !PHONE_RE.test(r.phone_number.trim());
              const ok = matches(r, conditions);
              return (
                <tr key={i} className="border-b">
                  <td className="px-2 text-center text-muted-foreground">{i + 1}</td>
                  {columns.map((c) => (
                    <td key={c} className="p-1">
                      <Input aria-label={`${c} for contact ${i + 1}`} value={r[c] ?? ""} placeholder={c === "phone_number" ? "+15551234567" : ""}
                        className={cn("h-8 font-mono text-xs", c === "phone_number" && badPhone && "border-destructive")}
                        onChange={(e) => onChange(columns, contacts.map((x, j) => (j === i ? { ...x, [c]: e.target.value } : x)))} />
                    </td>
                  ))}
                  {conditions.length > 0 && <td className="px-2"><span className={cn("rounded px-1.5 py-0.5 font-medium", ok ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>{ok ? "Will call" : "Skipped"}</span></td>}
                  <td><Button type="button" variant="ghost" size="icon" aria-label={`Remove contact ${i + 1}`} onClick={() => onChange(columns, contacts.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => onChange(columns, [...contacts, blank()])}><Plus className="size-3.5" />Add contact</Button>
        <div className="flex gap-1">
          <Input value={newCol} onChange={(e) => setNewCol(e.target.value)} placeholder="new field e.g. plan" className="h-8 w-40 font-mono text-xs" aria-label="New field name"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCol(); } }} />
          <Button type="button" variant="outline" size="sm" onClick={addCol}>Add field</Button>
        </div>
      </div>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">Paste / import many contacts</summary>
        <p className="mt-2 text-xs text-muted-foreground">Upload a CSV file or paste CSV / tab-separated rows (from a spreadsheet). The first line must be a header that includes <code>phone_number</code>.</p>
        <Textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} className="mt-2 font-mono text-xs" aria-label="Pasted contacts"
          placeholder={"phone_number,customer_name,plan\n+15551234567,John Doe,pro"} />
        {pasteErr && <p className="mt-1 text-xs text-destructive">{pasteErr}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="secondary" className="gap-1" onClick={() => doImport()}><Upload className="size-3.5" />Import pasted</Button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent">
            <Upload className="size-3.5" />Upload CSV file
            <input type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only"
              onChange={async (e) => { const file = e.target.files?.[0]; if (file) doImport(await file.text()); e.target.value = ""; }} />
          </label>
        </div>
      </details>
    </div>
  );
}

export function ConditionsEditor({ value, columns, onChange }: { value: Condition[]; columns: string[]; onChange: (v: Condition[]) => void }) {
  return (
    <div className="space-y-2">
      {value.map((c, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
          <select aria-label="Column" className={selCls} value={c.column} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, column: e.target.value } : x)))}>
            <option value="">column…</option>{columns.map((k) => <option key={k}>{k}</option>)}
          </select>
          <select aria-label="Operator" className={selCls} value={c.operator} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, operator: e.target.value } : x)))}>
            {OPERATORS.map((o) => <option key={o}>{o}</option>)}
          </select>
          <Input aria-label="Value" value={c.value} placeholder="value" onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
          <Button type="button" variant="ghost" size="icon" aria-label="Remove condition" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => onChange([...value, { column: "", operator: "equals", value: "" }])}><Plus className="size-3.5" />Add condition</Button>
    </div>
  );
}
