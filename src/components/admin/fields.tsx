import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import type { TableName } from "@/lib/supabase/database.types";
import { RichTextEditor } from "./rich-text-editor";
import { ImageField } from "./media";
import { db } from "./session";

export type FieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "number"
  | "money"
  | "date"
  | "datetime"
  | "email"
  | "url"
  | "slug"
  | "select"
  | "relation"
  | "boolean"
  | "tags"
  | "image"
  | "video"
  | "repeater"
  | "profile";

export interface SubField {
  key: string;
  label: string;
  type?: "text" | "textarea" | "tags";
  required?: boolean;
}

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  options?: readonly string[] | { value: string; label: string }[];
  relation?: { table: TableName; label: string; value?: string; order?: string };
  max?: number;
  min?: number;
  span?: "full" | "half";
  subfields?: SubField[];
  itemLabel?: string;
  readOnly?: boolean;
  /** Only show when another field has this value. */
  when?: { key: string; equals: unknown[] };
  slugFrom?: string;
}

export type Values = Record<string, unknown>;

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** Client-side validation mirroring the database constraints. Returns messages keyed by field. */
export function validate(fields: FieldDef[], values: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.when && !f.when.equals.includes(values[f.when.key])) continue;
    const v = values[f.key];
    const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
    if (f.required && empty) {
      errors[f.key] = `${f.label} is required.`;
      continue;
    }
    if (empty) continue;
    if (typeof v === "string" && f.max && v.length > f.max)
      errors[f.key] = `Keep ${f.label.toLowerCase()} under ${f.max} characters.`;
    if (f.type === "email" && typeof v === "string" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))
      errors[f.key] = "Enter a valid email address.";
    if (
      (f.type === "url" || f.type === "image" || f.type === "video") &&
      typeof v === "string" &&
      !(/^https?:\/\/\S+$/i.test(v) || (f.type !== "url" && /^\/[^/\s]\S*$/.test(v)))
    )
      errors[f.key] =
        f.type === "url"
          ? "Enter a full address starting with https://"
          : "Enter a full address starting with https://, or a site path such as /work/name/cover.webp";
    if (f.type === "slug" && typeof v === "string" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v))
      errors[f.key] = "Use lowercase letters, numbers and single hyphens.";
    if (
      (f.type === "number" || f.type === "money") &&
      (Number.isNaN(Number(v)) || (f.min !== undefined && Number(v) < f.min))
    )
      errors[f.key] =
        f.min !== undefined
          ? `${f.label} must be ${f.min} or more.`
          : `${f.label} must be a number.`;
    if (f.type === "repeater" && Array.isArray(v) && f.subfields) {
      v.forEach((item, i) => {
        for (const sf of f.subfields!) {
          if (sf.required && !String((item as Values)[sf.key] ?? "").trim())
            errors[f.key] = `${f.itemLabel ?? "Item"} ${i + 1}: ${sf.label} is required.`;
        }
      });
    }
  }
  return errors;
}

function useRelationOptions(relation: FieldDef["relation"]) {
  return useQuery({
    queryKey: ["relation", relation?.table, relation?.label],
    enabled: Boolean(relation),
    queryFn: async () => {
      const valueKey = relation!.value ?? "id";
      const { data, error } = await db()
        .from(relation!.table)
        .select("*")
        .order(relation!.order ?? relation!.label)
        .limit(500);
      if (error) throw error;
      return (data as unknown as Values[]).map((r) => ({
        value: String(r[valueKey]),
        label: String(r[relation!.label] ?? r[valueKey]),
      }));
    },
  });
}

function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await db()
        .from("profiles")
        .select("id,email,full_name")
        .order("email");
      if (error) throw error;
      return data.map((p) => ({ value: p.id, label: p.full_name || p.email }));
    },
  });
}

export function TagsInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string | undefined;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) onChange([...value, ...parts.filter((p) => !value.includes(p))]);
    setDraft("");
  };
  return (
    <div className="ad-tags">
      {value.map((t, i) => (
        <span key={t} className="ad-tag">
          {t}
          <button
            type="button"
            aria-label={`Remove ${t}`}
            onClick={() => onChange(value.filter((_, n) => n !== i))}
          >
            <X />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        placeholder={value.length ? "" : (placeholder ?? "Type and press Enter")}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
          if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
      />
    </div>
  );
}

export function Repeater({
  id,
  field,
  value,
  onChange,
}: {
  id: string;
  field: FieldDef;
  value: Values[];
  onChange: (v: Values[]) => void;
}) {
  const subs = field.subfields ?? [];
  const blank = Object.fromEntries(subs.map((s) => [s.key, s.type === "tags" ? [] : ""]));
  const move = (i: number, d: number) => {
    const next = [...value];
    const [item] = next.splice(i, 1);
    next.splice(i + d, 0, item!);
    onChange(next);
  };
  return (
    <div className="ad-repeater" id={id}>
      {value.map((item, i) => (
        <fieldset key={i} className="ad-repeater-item">
          <legend>
            {field.itemLabel ?? "Item"} {i + 1}
          </legend>
          <div className="ad-repeater-tools">
            <button
              type="button"
              className="ad-icon"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              className="ad-icon"
              aria-label="Move down"
              disabled={i === value.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              className="ad-icon ad-icon-danger"
              aria-label={`Remove ${field.itemLabel ?? "item"} ${i + 1}`}
              onClick={() => onChange(value.filter((_, n) => n !== i))}
            >
              <Trash2 />
            </button>
          </div>
          {subs.map((sf) => {
            const sid = `${id}-${i}-${sf.key}`;
            const v = item[sf.key];
            const set = (nv: unknown) =>
              onChange(value.map((it, n) => (n === i ? { ...it, [sf.key]: nv } : it)));
            return (
              <div className="ad-field" key={sf.key}>
                <label htmlFor={sid}>
                  {sf.label}
                  {sf.required ? "" : " (optional)"}
                </label>
                {sf.type === "textarea" ? (
                  <textarea
                    id={sid}
                    rows={2}
                    value={String(v ?? "")}
                    onChange={(e) => set(e.target.value)}
                  />
                ) : sf.type === "tags" ? (
                  <TagsInput
                    id={sid}
                    value={Array.isArray(v) ? (v as string[]) : []}
                    onChange={set}
                  />
                ) : (
                  <input id={sid} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />
                )}
              </div>
            );
          })}
        </fieldset>
      ))}
      <button
        type="button"
        className="ad-btn ad-btn-sm"
        onClick={() => onChange([...value, { ...blank }])}
      >
        <Plus /> Add {(field.itemLabel ?? "item").toLowerCase()}
      </button>
    </div>
  );
}

function SelectOptions({ options }: { options: FieldDef["options"] }) {
  return (
    <>
      {(options ?? []).map((o) =>
        typeof o === "string" ? (
          <option key={o} value={o}>
            {o}
          </option>
        ) : (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ),
      )}
    </>
  );
}

function RelationSelect({
  id,
  field,
  value,
  onChange,
}: {
  id: string;
  field: FieldDef;
  value: string;
  onChange: (v: string | null) => void;
}) {
  const { data, isLoading } = useRelationOptions(field.relation);
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value || null)}
      disabled={isLoading}
    >
      <option value="">{isLoading ? "Loading…" : "None"}</option>
      {(data ?? []).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function ProfileSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string | null) => void;
}) {
  const { data } = useProfiles();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">Unassigned</option>
      {(data ?? []).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function FieldInput({
  field,
  value,
  onChange,
  values,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
  values: Values;
}) {
  const id = `f-${field.key}`;
  const str = value === null || value === undefined ? "" : String(value);
  const common = {
    id,
    "aria-invalid": undefined,
    readOnly: field.readOnly,
    placeholder: field.placeholder,
  };
  const slugTouched = useRef(Boolean(str));
  useEffect(() => {
    if (field.type === "slug" && field.slugFrom && !slugTouched.current) {
      const source = String(values[field.slugFrom] ?? "");
      if (source) onChange(slugify(source));
    }
  }, [field.type === "slug" && field.slugFrom ? values[field.slugFrom] : null]);
  switch (field.type) {
    case "textarea":
      return (
        <textarea
          {...common}
          rows={field.max && field.max > 5000 ? 18 : 4}
          value={str}
          maxLength={field.max}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "richtext":
      return <RichTextEditor id={id} label={field.label} value={str} onChange={onChange} />;
    case "number":
    case "money":
      return (
        <input
          {...common}
          type="number"
          inputMode="decimal"
          step={field.type === "money" ? "0.01" : "1"}
          min={field.min}
          value={str}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
      );
    case "date":
      return (
        <input
          {...common}
          type="date"
          value={str.slice(0, 10)}
          onChange={(e) => onChange(e.target.value || null)}
        />
      );
    case "datetime":
      return (
        <input
          {...common}
          type="datetime-local"
          value={str ? new Date(str).toISOString().slice(0, 16) : ""}
          onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)}
        />
      );
    case "email":
      return (
        <input {...common} type="email" value={str} onChange={(e) => onChange(e.target.value)} />
      );
    case "url":
      return (
        <input
          {...common}
          type="url"
          value={str}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      );
    case "slug":
      return (
        <input
          {...common}
          value={str}
          onChange={(e) => {
            slugTouched.current = true;
            onChange(slugify(e.target.value) + (e.target.value.endsWith("-") ? "-" : ""));
          }}
          onBlur={(e) => onChange(slugify(e.target.value))}
        />
      );
    case "select":
      return (
        <select id={id} value={str} onChange={(e) => onChange(e.target.value)}>
          {!field.required && <option value="">—</option>}
          <SelectOptions options={field.options} />
        </select>
      );
    case "relation":
      return <RelationSelect id={id} field={field} value={str} onChange={onChange} />;
    case "profile":
      return <ProfileSelect id={id} value={str} onChange={onChange} />;
    case "boolean":
      return (
        <label className="ad-switch">
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span aria-hidden="true" />
          <span>{value ? "On" : "Off"}</span>
        </label>
      );
    case "tags":
      return (
        <TagsInput
          id={id}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={onChange}
          placeholder={field.placeholder}
        />
      );
    case "repeater":
      return (
        <Repeater
          id={id}
          field={field}
          value={Array.isArray(value) ? (value as Values[]) : []}
          onChange={onChange}
        />
      );
    default:
      return (
        <input
          {...common}
          value={str}
          maxLength={field.max}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

/** Renders a list of fields with labels, hints and errors in a two-column grid. */
export function FieldGrid({
  fields,
  values,
  errors,
  onChange,
}: {
  fields: FieldDef[];
  values: Values;
  errors: Record<string, string>;
  onChange: (key: string, value: unknown) => void;
}) {
  return (
    <div className="ad-form-grid">
      {fields.map((f) => {
        if (f.when && !f.when.equals.includes(values[f.when.key])) return null;
        if (f.type === "image" || f.type === "video") {
          return (
            <div key={f.key} className="ad-span-full">
              <ImageField
                id={`f-${f.key}`}
                label={f.label}
                hint={f.hint}
                accept={f.type}
                value={String(values[f.key] ?? "")}
                onChange={(url) => onChange(f.key, url)}
              />
              {errors[f.key] && (
                <p className="ad-field-error" role="alert">
                  {errors[f.key]}
                </p>
              )}
            </div>
          );
        }
        const full =
          f.span === "full" || ["textarea", "richtext", "repeater", "tags"].includes(f.type);
        return (
          <FieldWrap
            key={f.key}
            id={`f-${f.key}`}
            label={f.label}
            required={f.required}
            hint={f.hint}
            error={errors[f.key]}
            full={full}
            isSwitch={f.type === "boolean"}
          >
            <FieldInput
              field={f}
              value={values[f.key]}
              values={values}
              onChange={(v) => onChange(f.key, v)}
            />
          </FieldWrap>
        );
      })}
    </div>
  );
}

export function FieldWrap({
  id,
  label,
  required,
  hint,
  error,
  full,
  isSwitch,
  children,
}: {
  id: string;
  label: string;
  required?: boolean | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  full?: boolean;
  isSwitch?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`ad-field ${full ? "ad-span-full" : ""}`}
      data-invalid={error ? true : undefined}
    >
      {isSwitch ? (
        <span className="ad-label">{label}</span>
      ) : (
        <label htmlFor={id}>
          {label}
          {required ? (
            <span className="ad-req" aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
        </label>
      )}
      {hint && <p className="ad-hint">{hint}</p>}
      {children}
      {error && (
        <p className="ad-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
