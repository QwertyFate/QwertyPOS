// Minimal PostgREST stand-in for `npm run dev:demo` — serves the in-memory
// demo data in demo-data.mjs on http://127.0.0.1:<port>/rest/v1/*.
// Supports what the app uses: eq/neq/gt/gte/lt/lte/in/like filters, order,
// limit/offset (range), count=exact + HEAD, single/maybeSingle, insert,
// upsert (on_conflict), update, delete, and the create_sale RPC.

import http from "node:http";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import { db, applyFilters, applyOrder, handleCreateSale, handleAdjustStock, nextAudit } from "./demo-data.mjs";

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

const pgError = (code, message) => ({ code, details: null, hint: null, message });

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : null);
      } catch {
        resolve(null);
      }
    });
  });
}

function insertRow(table, item) {
  const nowIso = new Date().toISOString();
  if (table === "settings") return { key: item.key, value: item.value };
  if (table === "categories") {
    return { id: crypto.randomUUID(), emoji: "", sort_order: 0, created_at: nowIso, ...item };
  }
  if (table === "products") {
    return { id: crypto.randomUUID(), active: true, sort_order: 0, category_id: null, stock: null, cost: null, created_at: nowIso, updated_at: nowIso, ...item };
  }
  if (table === "audit_logs") {
    return { id: nextAudit(), created_at: nowIso, actor: "Staff", ...item };
  }
  return { id: crypto.randomUUID(), created_at: nowIso, ...item };
}

function isDuplicateCategory(rows, name, selfId) {
  const needle = String(name ?? "").trim().toLowerCase();
  return rows.some((r) => r.id !== selfId && String(r.name).trim().toLowerCase() === needle);
}

export function createDemoHandler() {
  return async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const seg = url.pathname.split("/").filter(Boolean);
    if (seg[0] !== "rest" || seg[1] !== "v1") return send(res, 404, { message: `not found: ${url.pathname}` });
    if (seg[2] === "rpc") {
      if (seg[3] === "create_sale") {
        const result = handleCreateSale(await readBody(req));
        if (result.error) return send(res, 400, pgError("P0001", result.error));
        return send(res, 200, result);
      }
      if (seg[3] === "adjust_stock") {
        const result = handleAdjustStock(await readBody(req));
        if (typeof result === "object" && result?.error) {
          return send(res, 400, pgError("P0001", result.error));
        }
        return send(res, 200, result);
      }
      return send(res, 404, { message: `unknown rpc ${seg[3]}` });
    }

    const table = seg[2];
    const rows = db[table];
    if (!rows) return send(res, 404, { message: `unknown table ${table}` });
    const prefer = String(req.headers.prefer ?? "");
    const accept = String(req.headers.accept ?? "");

    if (req.method === "GET" || req.method === "HEAD") {
      const filtered = applyFilters(rows, url.searchParams);
      const total = filtered.length;
      let out = applyOrder(filtered, url.searchParams.get("order"));
      // PostgREST applies offset first, then limit (supabase-js `.range()`).
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = url.searchParams.get("limit");
      if (offset) out = out.slice(offset);
      if (limit !== null) out = out.slice(0, Number(limit));

      const headers = {};
      if (prefer.includes("count=exact")) {
        headers["content-range"] = out.length > 0 ? `${offset}-${offset + out.length - 1}/${total}` : `*/${total}`;
      }
      if (req.method === "HEAD") return send(res, 200, undefined, headers);

      if (accept.includes("vnd.pgrst.object+json")) {
        if (out.length === 1) return send(res, 200, out[0], headers);
        return send(res, 406, pgError("PGRST116", "JSON object requested, multiple (or no) rows returned"), headers);
      }
      return send(res, 200, out, headers);
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      const list = Array.isArray(body) ? body : [body];
      const merge = prefer.includes("merge-duplicates");
      const conflictKeys = (url.searchParams.get("on_conflict") ?? "").split(",").filter(Boolean);
      const out = [];
      for (const item of list) {
        if (merge && conflictKeys.length > 0) {
          const existing = rows.find((r) => conflictKeys.every((k) => String(r[k]) === String(item[k])));
          if (existing) {
            Object.assign(existing, item);
            out.push(existing);
            continue;
          }
        }
        if (table === "categories" && isDuplicateCategory(rows, item.name, null)) {
          return send(res, 409, pgError("23505", 'duplicate key value violates unique constraint "categories_name_key"'));
        }
        const row = insertRow(table, item);
        rows.push(row);
        out.push(row);
      }
      if (accept.includes("vnd.pgrst.object+json")) return send(res, 201, out[0]);
      return send(res, 201, out);
    }

    if (req.method === "PATCH") {
      const body = await readBody(req);
      const targets = applyFilters(rows, url.searchParams);
      if (table === "categories") {
        for (const t of targets) {
          if (body?.name !== undefined && isDuplicateCategory(rows, body.name, t.id)) {
            return send(res, 409, pgError("23505", 'duplicate key value violates unique constraint "categories_name_key"'));
          }
        }
      }
      for (const t of targets) {
        Object.assign(t, body);
        if (table === "products") t.updated_at = new Date().toISOString();
      }
      return send(res, 204, undefined);
    }

    if (req.method === "DELETE") {
      const targets = applyFilters(rows, url.searchParams);
      const keep = rows.filter((r) => !targets.includes(r));
      rows.length = 0;
      rows.push(...keep);
      return send(res, 204, undefined);
    }

    return send(res, 405, { message: `method ${req.method} not allowed` });
  };
}

export function startDemoServer(port) {
  const server = http.createServer(createDemoHandler());
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

// `node scripts/demo-server.mjs` → run the mock alone on DEMO_MOCK_PORT (54399).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.DEMO_MOCK_PORT ?? 54399);
  startDemoServer(port).then(() => {
    console.log(`[demo] mock Supabase (PostgREST) on http://127.0.0.1:${port}`);
  });
}

