// Local stand-in for the Supabase HTTP APIs (REST, Auth, Storage) on top of the local Postgres
// verification database. Every request runs under the anon / authenticated / service_role
// database role with request.jwt.claims set, so the real RLS policies from the migrations apply.
//
// Development and testing only — never deploy this. Start with:
//   node scripts/local-stack/server.mjs            (listens on 127.0.0.1:54321)
// and point the app at it with VITE_SUPABASE_URL=http://127.0.0.1:54321 and the anon key it prints.
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const PORT = Number(process.env.STACK_PORT ?? 54321);
const SECRET = process.env.STACK_JWT_SECRET ?? "local-verification-secret-not-for-production";
const STORAGE_DIR = process.env.STACK_STORAGE_DIR ?? "/tmp/bc-storage";
const sql = postgres({
  host: "127.0.0.1",
  user: "postgres",
  database: process.env.PGDATABASE ?? "buildcraft",
  max: 8,
  onnotice: () => {},
});

// ---------------------------------------------------------------- JWT
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
function sign(payload) {
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64(payload);
  const sig = crypto.createHmac("sha256", SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
function verify(token) {
  const [h, b, s] = String(token).split(".");
  if (!h || !b || !s) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(`${h}.${b}`).digest("base64url");
  if (
    expected.length !== s.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(s))
  )
    return null;
  const claims = JSON.parse(Buffer.from(b, "base64url").toString());
  if (claims.exp && claims.exp < Date.now() / 1000) return null;
  return claims;
}
export const ANON_KEY = sign({ role: "anon", iss: "local-stack" });
export const SERVICE_KEY = sign({ role: "service_role", iss: "local-stack" });

const hashPassword = (pw) => crypto.createHash("sha256").update(`local:${pw}`).digest("hex");

function claimsFor(req) {
  const auth = req.headers.authorization?.replace(/^Bearer /, "");
  const apikey = req.headers.apikey;
  const claims = (auth && verify(auth)) || (apikey && verify(apikey));
  if (!claims) return null;
  return claims;
}

// ---------------------------------------------------------------- helpers
const IDENT = /^[a-z_][a-z0-9_]*$/;
const ident = (v) => {
  if (!IDENT.test(v)) throw httpError(400, "PGRST100", `Invalid identifier: ${v}`);
  return `"${v}"`;
};
function httpError(status, code, message, details = null) {
  const e = new Error(message);
  Object.assign(e, { status, code, details });
  return e;
}
function send(res, status, body, headers = {}) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD",
    "Access-Control-Expose-Headers": "Content-Range, X-Total-Count",
  };
  if (body === undefined || body === null) {
    res.writeHead(status, { ...cors, ...headers });
    return res.end();
  }
  const isBuf = Buffer.isBuffer(body);
  res.writeHead(status, {
    "Content-Type": isBuf
      ? (headers["Content-Type"] ?? "application/octet-stream")
      : "application/json",
    ...cors,
    ...headers,
  });
  res.end(isBuf ? body : JSON.stringify(body));
}
async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}
function pgError(err, role) {
  const map = {
    42501: role === "anon" ? 401 : 403,
    23505: 409,
    23503: 409,
    23514: 400,
    22023: 400,
    P0002: 404,
    P0429: 429,
    "22P02": 400,
    23502: 400,
  };
  return {
    status: err.status ?? map[err.code] ?? 400,
    body: {
      code: err.code ?? "PGRST000",
      message: err.message,
      details: err.detail ?? err.details ?? null,
      hint: err.hint ?? null,
    },
  };
}

const columnCache = new Map();
async function columns(table) {
  if (columnCache.has(table)) return columnCache.get(table);
  const rows = await sql`select a.attname as name, format_type(a.atttypid, a.atttypmod) as type
    from pg_attribute a where a.attrelid = ${"public." + table}::regclass and a.attnum > 0 and not a.attisdropped`;
  if (!rows.length) throw httpError(404, "PGRST205", `Could not find the table 'public.${table}'`);
  const map = Object.fromEntries(rows.map((r) => [r.name, r.type]));
  columnCache.set(table, map);
  return map;
}
function pgLiteral(value, type) {
  if (value === null || value === undefined) return null;
  if (type.endsWith("[]") && Array.isArray(value)) {
    return (
      "{" +
      value
        .map((v) =>
          v === null ? "NULL" : `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`,
        )
        .join(",") +
      "}"
    );
  }
  if (type === "jsonb" || type === "json") return JSON.stringify(value);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// Parses one PostgREST filter "op.value" into SQL.
function filterSql(col, expr, types, params) {
  let negate = false;
  if (expr.startsWith("not.")) {
    negate = true;
    expr = expr.slice(4);
  }
  const dot = expr.indexOf(".");
  const op = expr.slice(0, dot);
  const raw = expr.slice(dot + 1);
  const type = types[col];
  if (!type) throw httpError(400, "42703", `column ${col} does not exist`);
  const c = ident(col);
  const p = (v, t = type) => {
    params.push(v);
    return `$${params.length}::text::${t}`;
  };
  let out;
  switch (op) {
    case "eq":
      out = `${c} = ${p(raw)}`;
      break;
    case "neq":
      out = `${c} <> ${p(raw)}`;
      break;
    case "gt":
      out = `${c} > ${p(raw)}`;
      break;
    case "gte":
      out = `${c} >= ${p(raw)}`;
      break;
    case "lt":
      out = `${c} < ${p(raw)}`;
      break;
    case "lte":
      out = `${c} <= ${p(raw)}`;
      break;
    case "like":
      out = `${c}::text like ${p(raw.replace(/\*/g, "%"), "text")}`;
      break;
    case "ilike":
      out = `${c}::text ilike ${p(raw.replace(/\*/g, "%"), "text")}`;
      break;
    case "is":
      out = `${c} is ${{ null: "null", true: "true", false: "false" }[raw] ?? "null"}`;
      break;
    case "in": {
      const items = raw
        .replace(/^\(|\)$/g, "")
        .split(",")
        .map((s) => s.replace(/^"|"$/g, ""));
      out = items.length ? `${c} in (${items.map((i) => p(i)).join(",")})` : "false";
      break;
    }
    case "cs":
      out = `${c} @> ${p(raw)}`;
      break;
    case "ov":
      out = `${c} && ${p(raw)}`;
      break;
    default:
      throw httpError(400, "PGRST100", `Unsupported operator ${op}`);
  }
  return negate ? `not (${out})` : out;
}
function splitTopLevel(s) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts;
}
function orSql(expr, types, params, joiner = " or ") {
  const inner = expr.replace(/^\(|\)$/g, "");
  return (
    "(" +
    splitTopLevel(inner)
      .map((part) => {
        const m = part.match(/^(and|or)(\(.*\))$/);
        if (m) return orSql(m[2], types, params, m[1] === "and" ? " and " : " or ");
        const d = part.indexOf(".");
        return filterSql(part.slice(0, d), part.slice(d + 1), types, params);
      })
      .join(joiner) +
    ")"
  );
}
function whereClause(url, types, params) {
  const conds = [];
  for (const [key, value] of url.searchParams) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    if (key === "or") conds.push(orSql(value, types, params));
    else if (key === "and") conds.push(orSql(value, types, params, " and "));
    else conds.push(filterSql(key, value, types, params));
  }
  return conds.length ? ` where ${conds.join(" and ")}` : "";
}
function selectList(url, types) {
  const raw = url.searchParams.get("select") ?? "*";
  if (raw === "*" || raw === "") return "*";
  return splitTopLevel(raw)
    .map((col) => {
      if (col.includes("("))
        throw httpError(400, "PGRST100", "Embedded resources are not supported by the local stack");
      const [name, alias] = col.includes(":") ? col.split(":").reverse() : [col, null];
      if (!types[name.trim()]) throw httpError(400, "42703", `column ${name} does not exist`);
      return alias ? `${ident(name.trim())} as ${ident(alias.trim())}` : ident(name.trim());
    })
    .join(", ");
}
function orderClause(url, types) {
  const raw = url.searchParams.get("order");
  if (!raw) return "";
  return (
    " order by " +
    raw
      .split(",")
      .map((part) => {
        const [col, dir, nulls] = part.split(".");
        if (!types[col]) throw httpError(400, "42703", `column ${col} does not exist`);
        return `${ident(col)} ${dir === "desc" ? "desc" : "asc"}${nulls === "nullsfirst" ? " nulls first" : nulls === "nullslast" ? " nulls last" : ""}`;
      })
      .join(", ")
  );
}

async function asRole(claims, fn) {
  const role = ["anon", "authenticated", "service_role"].includes(claims.role)
    ? claims.role
    : "anon";
  return sql.begin(async (tx) => {
    await tx.unsafe(`set local role ${role}`);
    await tx`select set_config('request.jwt.claims', ${JSON.stringify(claims)}, true)`;
    return fn(tx, role);
  });
}

// ---------------------------------------------------------------- REST
async function rest(req, res, url, claims) {
  const parts = url.pathname.replace(/^\/rest\/v1\/?/, "").split("/");
  const prefer = req.headers.prefer ?? "";
  const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
  if (parts[0] === "rpc") return rpc(req, res, parts[1], url, claims, single);
  const table = parts[0];
  const types = await columns(table);
  const method = req.method;
  const bodyBuf = ["POST", "PATCH", "PUT"].includes(method) ? await readBody(req) : null;
  const body = bodyBuf?.length ? JSON.parse(bodyBuf.toString()) : null;
  const params = [];
  try {
    const result = await asRole(claims, async (tx) => {
      if (method === "GET" || method === "HEAD") {
        const where = whereClause(url, types, params);
        const limit = url.searchParams.get("limit");
        const offset = url.searchParams.get("offset");
        const q = `select coalesce(jsonb_agg(to_jsonb(t)), '[]') as rows from (select ${selectList(url, types)} from public.${ident(table)}${where}${orderClause(url, types)}${limit ? ` limit ${Number(limit)}` : ""}${offset ? ` offset ${Number(offset)}` : ""}) t`;
        const [{ rows }] = await tx.unsafe(q, params);
        let count = null;
        if (prefer.includes("count=")) {
          const cparams = [];
          const [{ n }] = await tx.unsafe(
            `select count(*)::int as n from public.${ident(table)}${whereClause(url, types, cparams)}`,
            cparams,
          );
          count = n;
        }
        return { rows, count };
      }
      if (method === "POST") {
        const items = Array.isArray(body) ? body : [body];
        if (!items.length) return { rows: [] };
        const cols = url.searchParams.get("columns")?.split(",").map((c) => c.replace(/^"|"$/g, "")) ?? [
          ...new Set(items.flatMap((i) => Object.keys(i))),
        ];
        const values = items
          .map(
            (item) =>
              "(" +
              cols
                .map((col) => {
                  if (!types[col])
                    throw httpError(
                      400,
                      "PGRST204",
                      `Could not find the '${col}' column of '${table}'`,
                    );
                  if (!(col in item)) return "default";
                  params.push(pgLiteral(item[col], types[col]));
                  return `$${params.length}::text::${types[col]}`;
                })
                .join(",") +
              ")",
          )
          .join(",");
        let conflict = "";
        if (prefer.includes("resolution=")) {
          const target = url.searchParams.get("on_conflict") ?? "id";
          const updates = cols
            .filter((c) => !target.split(",").includes(c))
            .map((c) => `${ident(c)} = excluded.${ident(c)}`);
          conflict =
            prefer.includes("ignore-duplicates") || !updates.length
              ? ` on conflict (${target.split(",").map(ident).join(",")}) do nothing`
              : ` on conflict (${target.split(",").map(ident).join(",")}) do update set ${updates.join(",")}`;
        }
        const q = `with t as (insert into public.${ident(table)} (${cols.map(ident).join(",")}) values ${values}${conflict} returning *) select coalesce(jsonb_agg(to_jsonb(t)), '[]') as rows from t`;
        const [{ rows }] = await tx.unsafe(q, params);
        return { rows, status: 201 };
      }
      if (method === "PATCH") {
        const sets = Object.entries(body ?? {}).map(([col, value]) => {
          if (!types[col])
            throw httpError(400, "PGRST204", `Could not find the '${col}' column of '${table}'`);
          params.push(pgLiteral(value, types[col]));
          return `${ident(col)} = $${params.length}::text::${types[col]}`;
        });
        const where = whereClause(url, types, params);
        const q = `with t as (update public.${ident(table)} set ${sets.join(",")}${where} returning *) select coalesce(jsonb_agg(to_jsonb(t)), '[]') as rows from t`;
        const [{ rows }] = await tx.unsafe(q, params);
        return { rows };
      }
      if (method === "DELETE") {
        const where = whereClause(url, types, params);
        const q = `with t as (delete from public.${ident(table)}${where} returning *) select coalesce(jsonb_agg(to_jsonb(t)), '[]') as rows from t`;
        const [{ rows }] = await tx.unsafe(q, params);
        return { rows };
      }
      throw httpError(405, "PGRST117", "Unsupported method");
    });
    return respondRows(res, result, prefer, single, method);
  } catch (err) {
    const e = pgError(err, claims.role);
    return send(res, e.status, e.body);
  }
}
function respondRows(res, { rows, count, status }, prefer, single, method) {
  const headers = {};
  if (count !== null && count !== undefined)
    headers["Content-Range"] = `${rows.length ? `0-${rows.length - 1}` : "*"}/${count}`;
  if (method !== "GET" && !prefer.includes("return=representation"))
    return send(res, status ?? 204, null, headers);
  if (single) {
    if (rows.length !== 1)
      return send(res, 406, {
        code: "PGRST116",
        message: "JSON object requested, multiple (or no) rows returned",
        details: `The result contains ${rows.length} rows`,
        hint: null,
      });
    return send(res, status ?? 200, rows[0], headers);
  }
  return send(res, status ?? 200, rows, headers);
}

async function rpc(req, res, fn, url, claims, single) {
  if (!IDENT.test(fn)) return send(res, 404, { code: "PGRST202", message: "Function not found" });
  const bodyBuf = req.method === "POST" ? await readBody(req) : null;
  const args = bodyBuf?.length
    ? JSON.parse(bodyBuf.toString())
    : Object.fromEntries(url.searchParams);
  try {
    const [meta] =
      await sql`select p.proargnames as names, (select array_agg(format_type(x, null)) from unnest(p.proargtypes) x) as types,
      t.typtype as rettype, p.prorettype = 'void'::regtype as is_void, p.proretset as retset
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype
      where n.nspname = 'public' and p.proname = ${fn} limit 1`;
    if (!meta)
      return send(res, 404, {
        code: "PGRST202",
        message: `Could not find the function public.${fn}`,
      });
    const params = [];
    const named = Object.entries(args)
      .map(([k, v]) => {
        const idx = (meta.names ?? []).indexOf(k);
        if (idx < 0) throw httpError(404, "PGRST202", `Function public.${fn} has no argument ${k}`);
        params.push(pgLiteral(v, meta.types[idx]));
        return `${ident(k)} => $${params.length}::text::${meta.types[idx]}`;
      })
      .join(", ");
    const call = `public.${ident(fn)}(${named})`;
    const value = await asRole(claims, async (tx) => {
      if (meta.retset) {
        const [{ r }] = await tx.unsafe(`select coalesce(jsonb_agg(to_jsonb(x)), '[]') as r from ${call} x`, params);
        return r;
      }
      if (meta.rettype === "c") {
        const [{ r }] = await tx.unsafe(`select to_jsonb(x) as r from ${call} x`, params);
        return r;
      }
      const [{ r }] = await tx.unsafe(`select to_jsonb(${call}) as r`, params);
      return meta.is_void ? null : r;
    });
    if (meta.is_void) return send(res, 200, null);
    return send(res, 200, value);
  } catch (err) {
    const e = pgError(err, claims.role);
    return send(res, e.status, e.body);
  }
}

// ---------------------------------------------------------------- Auth
async function userPayload(id) {
  const [u] =
    await sql`select id, email, raw_user_meta_data, created_at from auth.users where id = ${id}`;
  if (!u) return null;
  return {
    id: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    email_confirmed_at: u.created_at,
    app_metadata: { provider: "email" },
    user_metadata: u.raw_user_meta_data ?? {},
    created_at: u.created_at,
    updated_at: u.created_at,
  };
}
async function session(id) {
  const user = await userPayload(id);
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access_token = sign({
    sub: id,
    role: "authenticated",
    aud: "authenticated",
    email: user.email,
    exp,
    iss: "local-stack",
  });
  const refresh_token = sign({ sub: id, kind: "refresh", n: crypto.randomUUID() });
  return {
    access_token,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    refresh_token,
    user,
  };
}
async function auth(req, res, url, claims) {
  const route = url.pathname.replace(/^\/auth\/v1/, "");
  const body = ["POST", "PUT"].includes(req.method)
    ? JSON.parse((await readBody(req)).toString() || "{}")
    : {};
  if (route === "/token") {
    const grant = url.searchParams.get("grant_type");
    if (grant === "password") {
      const [u] =
        await sql`select id, encrypted_password from auth.users where lower(email) = lower(${body.email ?? ""})`;
      if (!u || u.encrypted_password !== hashPassword(body.password ?? "")) {
        return send(res, 400, {
          code: 400,
          error_code: "invalid_credentials",
          msg: "Invalid login credentials",
        });
      }
      return send(res, 200, await session(u.id));
    }
    if (grant === "refresh_token") {
      const c = verify(body.refresh_token);
      if (!c?.sub)
        return send(res, 400, {
          code: 400,
          error_code: "refresh_token_not_found",
          msg: "Invalid Refresh Token",
        });
      return send(res, 200, await session(c.sub));
    }
  }
  if (route === "/user" && req.method === "GET") {
    if (!claims?.sub)
      return send(res, 401, {
        code: 401,
        error_code: "no_authorization",
        msg: "This endpoint requires a valid Bearer token",
      });
    return send(res, 200, await userPayload(claims.sub));
  }
  if (route === "/user" && req.method === "PUT") {
    if (!claims?.sub) return send(res, 401, { code: 401, msg: "Unauthorized" });
    if (body.password)
      await sql`update auth.users set encrypted_password = ${hashPassword(body.password)} where id = ${claims.sub}`;
    return send(res, 200, await userPayload(claims.sub));
  }
  if (route === "/logout") return send(res, 204, null);
  if (route === "/recover") return send(res, 200, {});
  if (route === "/settings")
    return send(res, 200, { external: { email: true }, disable_signup: true });
  if (route === "/signup")
    return send(res, 403, {
      code: 403,
      error_code: "signup_disabled",
      msg: "Signups not allowed for this instance",
    });
  return send(res, 404, { msg: "Not found" });
}

// ---------------------------------------------------------------- Storage
async function storage(req, res, url, claims) {
  const route = decodeURIComponent(url.pathname.replace(/^\/storage\/v1/, ""));
  let m;
  try {
    if ((m = route.match(/^\/object\/public\/([^/]+)\/(.+)$/)) && req.method === "GET") {
      const [b] = await sql`select public from storage.buckets where id = ${m[1]}`;
      if (!b?.public)
        return send(res, 400, {
          statusCode: "404",
          error: "not_found",
          message: "Object not found",
        });
      return serveFile(res, m[1], m[2]);
    }
    if ((m = route.match(/^\/object\/sign\/([^/]+)\/(.+)$/))) {
      if (req.method === "POST") {
        const body = JSON.parse((await readBody(req)).toString() || "{}");
        const visible = await asRole(
          claims,
          (tx) => tx`select 1 from storage.objects where bucket_id = ${m[1]} and name = ${m[2]}`,
        );
        if (!visible.length)
          return send(res, 400, {
            statusCode: "404",
            error: "not_found",
            message: "Object not found",
          });
        const token = sign({
          url: `${m[1]}/${m[2]}`,
          exp: Math.floor(Date.now() / 1000) + Number(body.expiresIn ?? 60),
        });
        return send(res, 200, {
          signedURL: `/object/sign/${m[1]}/${encodeURIComponent(m[2]).replace(/%2F/g, "/")}?token=${token}`,
        });
      }
      const c = verify(url.searchParams.get("token"));
      if (!c || c.url !== `${m[1]}/${m[2]}`)
        return send(res, 400, {
          statusCode: "403",
          error: "invalid_signature",
          message: "Invalid token",
        });
      return serveFile(res, m[1], m[2]);
    }
    if ((m = route.match(/^\/object\/list\/([^/]+)$/)) && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      const prefix = body.prefix ? `${body.prefix.replace(/\/$/, "")}/` : "";
      const rows = await asRole(
        claims,
        (tx) => tx`select id, name, created_at, metadata from storage.objects
        where bucket_id = ${m[1]} and name like ${prefix + "%"} order by created_at desc limit ${body.limit ?? 100} offset ${body.offset ?? 0}`,
      );
      return send(
        res,
        200,
        rows.map((r) => ({ ...r, name: r.name.slice(prefix.length) })),
      );
    }
    if ((m = route.match(/^\/object\/([^/]+)$/)) && req.method === "DELETE") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      const rows = await asRole(
        claims,
        (tx) =>
          tx`delete from storage.objects where bucket_id = ${m[1]} and name in ${tx(body.prefixes ?? [])} returning name`,
      );
      for (const r of rows) fs.rmSync(path.join(STORAGE_DIR, m[1], r.name), { force: true });
      return send(
        res,
        200,
        rows.map((r) => ({ name: r.name, bucket_id: m[1] })),
      );
    }
    if ((m = route.match(/^\/object\/([^/]+)\/(.+)$/)) && ["POST", "PUT"].includes(req.method)) {
      const [bucket, name] = [m[1], m[2]];
      let data = await readBody(req);
      let mime = (req.headers["content-type"] ?? "application/octet-stream").split(";")[0];
      if (mime === "multipart/form-data")
        ({ data, mime } = parseMultipart(req.headers["content-type"], data));
      const [b] =
        await sql`select file_size_limit, allowed_mime_types from storage.buckets where id = ${bucket}`;
      if (!b)
        return send(res, 400, {
          statusCode: "404",
          error: "Bucket not found",
          message: "Bucket not found",
        });
      if (b.file_size_limit && data.length > Number(b.file_size_limit))
        return send(res, 413, {
          statusCode: "413",
          error: "Payload too large",
          message: "The object exceeded the maximum allowed size",
        });
      if (b.allowed_mime_types?.length && !b.allowed_mime_types.includes(mime))
        return send(res, 415, {
          statusCode: "415",
          error: "invalid_mime_type",
          message: `mime type ${mime} is not supported`,
        });
      const upsert = req.headers["x-upsert"] === "true";
      await asRole(claims, (tx) =>
        upsert
          ? tx`insert into storage.objects (bucket_id, name, owner, metadata) values (${bucket}, ${name}, ${claims.sub ?? null}, ${sql.json({ mimetype: mime, size: data.length })})
             on conflict (bucket_id, name) do update set metadata = excluded.metadata`
          : tx`insert into storage.objects (bucket_id, name, owner, metadata) values (${bucket}, ${name}, ${claims.sub ?? null}, ${sql.json({ mimetype: mime, size: data.length })})`,
      );
      const file = path.join(STORAGE_DIR, bucket, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
      fs.writeFileSync(file + ".mime", mime);
      return send(res, 200, { Key: `${bucket}/${name}`, Id: crypto.randomUUID() });
    }
  } catch (err) {
    const status = err.code === "42501" ? 403 : err.code === "23505" ? 409 : 400;
    return send(res, status, {
      statusCode: String(status),
      error: err.code === "42501" ? "Unauthorized" : "Error",
      message: err.code === "42501" ? "new row violates row-level security policy" : err.message,
    });
  }
  return send(res, 404, { message: "Not found" });
}
function parseMultipart(contentType, buf) {
  const boundary =
    "--" +
    contentType
      .match(/boundary=(?:"([^"]+)"|([^;]+))/i)
      .slice(1)
      .find(Boolean);
  let start = buf.indexOf(boundary);
  while (start !== -1) {
    const next = buf.indexOf(boundary, start + boundary.length);
    if (next === -1) break;
    const part = buf.subarray(start + boundary.length + 2, next - 2);
    const split = part.indexOf("\r\n\r\n");
    const head = part.subarray(0, split).toString();
    if (/filename=|name=""/.test(head) || /content-type/i.test(head)) {
      const type =
        head.match(/content-type:\s*([^\r\n;]+)/i)?.[1]?.trim() ?? "application/octet-stream";
      return { data: part.subarray(split + 4), mime: type };
    }
    start = next;
  }
  return { data: buf, mime: "application/octet-stream" };
}
function serveFile(res, bucket, name) {
  const file = path.join(STORAGE_DIR, bucket, name);
  if (!file.startsWith(path.join(STORAGE_DIR, bucket)) || !fs.existsSync(file))
    return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
  const mime = fs.existsSync(file + ".mime")
    ? fs.readFileSync(file + ".mime", "utf8")
    : "application/octet-stream";
  return send(res, 200, fs.readFileSync(file), {
    "Content-Type": mime,
    "Cache-Control": "no-cache",
  });
}

// ---------------------------------------------------------------- server
http
  .createServer(async (req, res) => {
    if (req.method === "OPTIONS") return send(res, 204, null);
    const url = new URL(req.url, `http://${req.headers.host}`);
    const claims = claimsFor(req);
    try {
      if (url.pathname.startsWith("/auth/v1")) return await auth(req, res, url, claims);
      if (
        url.pathname.startsWith("/storage/v1/object/public/") ||
        (url.pathname.startsWith("/storage/v1/object/sign/") && req.method === "GET")
      ) {
        return await storage(req, res, url, claims ?? { role: "anon" });
      }
      if (!claims) return send(res, 401, { message: "Invalid API key" });
      if (url.pathname.startsWith("/rest/v1")) return await rest(req, res, url, claims);
      if (url.pathname.startsWith("/storage/v1")) return await storage(req, res, url, claims);
      send(res, 404, { message: "Not found" });
    } catch (err) {
      send(res, err.status ?? 500, { code: err.code ?? "500", message: err.message });
    }
  })
  .listen(PORT, "127.0.0.1", () => {
    console.log(`local stack on http://127.0.0.1:${PORT}`);
    console.log(`ANON_KEY=${ANON_KEY}`);
    console.log(`SERVICE_KEY=${SERVICE_KEY}`);
  });

export { hashPassword };
