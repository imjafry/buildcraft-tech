import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { TableName } from "@/lib/supabase/database.types";
import { invalidateSiteData } from "@/lib/content/site-data";
import { db, friendlyError } from "./session";
import { FieldGrid, validate, type FieldDef, type Values } from "./fields";
import {
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  Sheet,
  SkeletonRows,
  Spinner,
} from "./ui";

export interface Column {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: Values) => ReactNode;
  className?: string;
}

export interface Filter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

export interface ResourceConfig {
  table: TableName;
  title: string;
  singular: string;
  description?: string;
  columns: Column[];
  fields: FieldDef[];
  searchFields?: string[];
  filters?: Filter[];
  defaultSort?: { key: string; ascending: boolean };
  /** Rows are manually ordered by this integer column (drag-free up/down controls). */
  orderable?: string;
  /** Public content: refresh the site cache after writes. */
  publicContent?: boolean;
  defaults?: Values;
  pageSize?: number;
  bulk?: { key: string; label: string; options: { value: unknown; label: string }[] }[];
  rowActions?: (row: Values, refresh: () => void) => ReactNode;
  headerActions?: ReactNode;
  toRow?: (values: Values) => Values;
  exportable?: boolean;
  emptyBody?: string;
}

const escapeLike = (v: string) => v.replace(/[,()*%]/g, " ").trim();

function toCsv(rows: Values[], columns: Column[]) {
  const esc = (v: unknown) => {
    const s = Array.isArray(v)
      ? v.join("; ")
      : v === null || v === undefined
        ? ""
        : typeof v === "object"
          ? JSON.stringify(v)
          : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    columns.map((c) => esc(c.label)).join(","),
    ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(",")),
  ].join("\n");
}

/** Generic list + create/edit/delete page for one table, enforced by RLS on the server. */
export function ResourcePage({
  config,
  initialEditId,
}: {
  config: ResourceConfig;
  initialEditId?: string | undefined;
}) {
  const qc = useQueryClient();
  const pageSize = config.pageSize ?? 20;
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(
    config.orderable
      ? { key: config.orderable, ascending: true }
      : (config.defaultSort ?? { key: "created_at", ascending: false }),
  );
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Values | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(0), [debounced, filters]);

  const key = [config.table, "list", debounced, filters, sort, page];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      let q = db().from(config.table).select("*", { count: "exact" });
      for (const [k, v] of Object.entries(filters)) if (v) q = q.eq(k as never, v as never);
      if (debounced && config.searchFields?.length) {
        const term = escapeLike(debounced);
        q = q.or(config.searchFields.map((f) => `${f}.ilike.*${term}*`).join(","));
      }
      q = q.order(sort.key as never, { ascending: sort.ascending });
      const { data, error, count } = await q.range(page * pageSize, page * pageSize + pageSize - 1);
      if (error) throw new Error(friendlyError(error));
      return { rows: (data ?? []) as unknown as Values[], count: count ?? 0 };
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: [config.table] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
    if (config.publicContent) invalidateSiteData();
  };

  useEffect(() => {
    if (!initialEditId) return;
    void db()
      .from(config.table)
      .select("*")
      .eq("id" as never, initialEditId as never)
      .maybeSingle()
      .then(({ data }) => data && setEditing(data as unknown as Values));
  }, [initialEditId, config.table]);

  const rows = query.data?.rows ?? [];
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(String(r["id"])));
  const toggleSort = (k: string) =>
    setSort((s) =>
      s.key === k ? { key: k, ascending: !s.ascending } : { key: k, ascending: true },
    );

  const bulkDelete = async () => {
    const ids = [...selected];
    const { error } = await db()
      .from(config.table)
      .delete()
      .in("id" as never, ids as never);
    if (error) return void toast.error(friendlyError(error));
    toast.success(
      `Deleted ${ids.length} ${ids.length === 1 ? config.singular.toLowerCase() : config.title.toLowerCase()}`,
    );
    setSelected(new Set());
    refresh();
  };
  const bulkUpdate = async (field: string, value: unknown) => {
    const ids = [...selected];
    const { error } = await db()
      .from(config.table)
      .update({ [field]: value } as never)
      .in("id" as never, ids as never);
    if (error) return void toast.error(friendlyError(error));
    toast.success(`Updated ${ids.length} records`);
    setSelected(new Set());
    refresh();
  };
  const move = async (row: Values, dir: -1 | 1) => {
    const col = config.orderable!;
    const index = rows.findIndex((r) => r["id"] === row["id"]);
    const other = rows[index + dir];
    if (!other) return;
    const a = Number(row[col] ?? index);
    const b = Number(other[col] ?? index + dir);
    const supabase = db();
    const [r1, r2] = await Promise.all([
      supabase
        .from(config.table)
        .update({ [col]: b === a ? a + dir : b } as never)
        .eq("id" as never, row["id"] as never),
      supabase
        .from(config.table)
        .update({ [col]: a } as never)
        .eq("id" as never, other["id"] as never),
    ]);
    if (r1.error || r2.error) return void toast.error(friendlyError(r1.error ?? r2.error));
    refresh();
  };
  const exportCsv = async () => {
    const { data, error } = await db().from(config.table).select("*").limit(5000);
    if (error) return void toast.error(friendlyError(error));
    const blob = new Blob([toCsv(data as unknown as Values[], config.columns)], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${config.table}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          <>
            {config.headerActions}
            {config.exportable && (
              <button type="button" className="ad-btn" onClick={() => void exportCsv()}>
                <Download /> Export CSV
              </button>
            )}
            <button
              type="button"
              className="ad-btn ad-btn-primary"
              onClick={() => setEditing({ ...(config.defaults ?? {}) })}
            >
              <Plus /> New {config.singular.toLowerCase()}
            </button>
          </>
        }
      />
      <div className="ad-toolbar">
        {config.searchFields?.length ? (
          <label className="ad-search">
            <Search aria-hidden="true" />
            <span className="sr-only">Search {config.title.toLowerCase()}</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${config.title.toLowerCase()}`}
            />
          </label>
        ) : null}
        {config.filters?.map((f) => (
          <label key={f.key} className="ad-filter">
            <span className="sr-only">{f.label}</span>
            <select
              value={filters[f.key] ?? ""}
              onChange={(e) => setFilters((s) => ({ ...s, [f.key]: e.target.value }))}
            >
              <option value="">All {f.label.toLowerCase()}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {selected.size > 0 && (
        <div className="ad-bulk" role="region" aria-label="Bulk actions">
          <span>{selected.size} selected</span>
          {config.bulk?.map((b) => (
            <label key={b.key} className="ad-filter">
              <span className="sr-only">{b.label}</span>
              <select
                value=""
                onChange={(e) => {
                  const opt = b.options[Number(e.target.value)];
                  if (opt) void bulkUpdate(b.key, opt.value);
                }}
              >
                <option value="">{b.label}…</option>
                {b.options.map((o, i) => (
                  <option key={o.label} value={i}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Confirm
            trigger={
              <button type="button" className="ad-btn ad-btn-danger ad-btn-sm">
                <Trash2 /> Delete
              </button>
            }
            title={`Delete ${selected.size} records?`}
            body="This permanently removes the selected records. This can’t be undone."
            onConfirm={bulkDelete}
          />
          <button
            type="button"
            className="ad-btn ad-btn-sm ad-btn-ghost"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </button>
        </div>
      )}
      {query.isLoading ? (
        <SkeletonRows cols={config.columns.length + 1} />
      ) : query.error ? (
        <ErrorNote error={(query.error as Error).message} />
      ) : !rows.length ? (
        <EmptyState
          title={
            debounced || Object.values(filters).some(Boolean)
              ? "Nothing matches"
              : `No ${config.title.toLowerCase()} yet`
          }
          body={
            debounced || Object.values(filters).some(Boolean)
              ? "Try a different search or filter."
              : config.emptyBody
          }
          action={
            <button
              type="button"
              className="ad-btn ad-btn-primary"
              onClick={() => setEditing({ ...(config.defaults ?? {}) })}
            >
              <Plus /> New {config.singular.toLowerCase()}
            </button>
          }
        />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th className="ad-col-check">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allSelected}
                    onChange={() =>
                      setSelected(
                        allSelected ? new Set() : new Set(rows.map((r) => String(r["id"]))),
                      )
                    }
                  />
                </th>
                {config.columns.map((c) => (
                  <th
                    key={c.key}
                    className={c.className}
                    aria-sort={
                      sort.key === c.key ? (sort.ascending ? "ascending" : "descending") : undefined
                    }
                  >
                    {c.sortable && !config.orderable ? (
                      <button type="button" onClick={() => toggleSort(c.key)}>
                        {c.label}{" "}
                        {sort.key === c.key ? (
                          sort.ascending ? (
                            <ArrowUp />
                          ) : (
                            <ArrowDown />
                          )
                        ) : (
                          <ArrowUpDown />
                        )}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                <th className="ad-col-actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const id = String(row["id"]);
                return (
                  <tr key={id} data-selected={selected.has(id) || undefined}>
                    <td className="ad-col-check">
                      <input
                        type="checkbox"
                        aria-label="Select row"
                        checked={selected.has(id)}
                        onChange={() =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (n.has(id)) n.delete(id);
                            else n.add(id);
                            return n;
                          })
                        }
                      />
                    </td>
                    {config.columns.map((c, ci) => (
                      <td key={c.key} className={c.className}>
                        {ci === 0 ? (
                          <button type="button" className="ad-link" onClick={() => setEditing(row)}>
                            {c.render ? c.render(row) : String(row[c.key] ?? "—")}
                          </button>
                        ) : c.render ? (
                          c.render(row)
                        ) : Array.isArray(row[c.key]) ? (
                          (row[c.key] as string[]).join(", ")
                        ) : (
                          String(row[c.key] ?? "—")
                        )}
                      </td>
                    ))}
                    <td className="ad-col-actions">
                      <div className="ad-row-actions">
                        {config.orderable && (
                          <>
                            <button
                              type="button"
                              className="ad-icon"
                              aria-label="Move up"
                              disabled={i === 0 && page === 0}
                              onClick={() => void move(row, -1)}
                            >
                              <ArrowUp />
                            </button>
                            <button
                              type="button"
                              className="ad-icon"
                              aria-label="Move down"
                              disabled={i === rows.length - 1}
                              onClick={() => void move(row, 1)}
                            >
                              <ArrowDown />
                            </button>
                          </>
                        )}
                        {config.rowActions?.(row, refresh)}
                        <button
                          type="button"
                          className="ad-icon"
                          aria-label="Edit"
                          onClick={() => setEditing(row)}
                        >
                          <Pencil />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={query.data?.count ?? 0} onPage={setPage} />
      {editing && (
        <RecordSheet
          config={config}
          record={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            refresh();
            setEditing(null);
          }}
          nextPosition={config.orderable ? (query.data?.count ?? 0) + 1 : undefined}
        />
      )}
    </>
  );
}

export function RecordSheet({
  config,
  record,
  onClose,
  onSaved,
  nextPosition,
}: {
  config: ResourceConfig;
  record: Values;
  onClose: () => void;
  onSaved: (row: Values) => void;
  nextPosition?: number | undefined;
}) {
  const isNew = !record["id"];
  const [values, setValues] = useState<Values>(record);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editable = useMemo(() => config.fields.filter((f) => !f.readOnly), [config.fields]);
  const save = async () => {
    const found = validate(config.fields, values);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Fix the highlighted fields.");
      return;
    }
    setSaving(true);
    setError("");
    const payload: Values = {};
    for (const f of editable) {
      if (f.when && !f.when.equals.includes(values[f.when.key])) continue;
      let v = values[f.key];
      if (
        v === "" &&
        ["relation", "profile", "date", "datetime", "number", "money"].includes(f.type)
      )
        v = null;
      if (v === undefined) continue;
      payload[f.key] = v;
    }
    if (isNew && config.orderable && payload[config.orderable] === undefined)
      payload[config.orderable] = nextPosition ?? 0;
    const row = config.toRow ? config.toRow(payload) : payload;
    const supabase = db();
    const result = isNew
      ? await supabase
          .from(config.table)
          .insert(row as never)
          .select()
          .single()
      : await supabase
          .from(config.table)
          .update(row as never)
          .eq("id" as never, record["id"] as never)
          .select()
          .single();
    setSaving(false);
    if (result.error) {
      setError(friendlyError(result.error));
      return;
    }
    toast.success(isNew ? `${config.singular} created` : `${config.singular} saved`);
    onSaved(result.data as unknown as Values);
  };
  const remove = async () => {
    const { error: e } = await db()
      .from(config.table)
      .delete()
      .eq("id" as never, record["id"] as never);
    if (e) return void toast.error(friendlyError(e));
    toast.success(`${config.singular} deleted`);
    onSaved(record);
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={
        isNew ? `New ${config.singular.toLowerCase()}` : `Edit ${config.singular.toLowerCase()}`
      }
      footer={
        <>
          {!isNew && (
            <Confirm
              trigger={
                <button type="button" className="ad-btn ad-btn-danger">
                  <Trash2 /> Delete
                </button>
              }
              title={`Delete this ${config.singular.toLowerCase()}?`}
              body="This permanently removes the record. This can’t be undone."
              onConfirm={remove}
            />
          )}
          <span className="ad-spacer" />
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void save()}
            disabled={saving}
          >
            {saving ? <Spinner /> : <Check />} {isNew ? "Create" : "Save changes"}
          </button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        noValidate
      >
        {error && <ErrorNote error={error} />}
        <FieldGrid
          fields={config.fields}
          values={values}
          errors={errors}
          onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))}
        />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
