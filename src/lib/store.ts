import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { get, put } from "@vercel/blob";
import { normalizeState, seedState, type State } from "./core";

/**
 * Persistence, in order:
 * 1. Postgres (DATABASE_URL / POSTGRES_URL) — JSON state row, own table.
 * 2. Private Vercel Blob (BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID + OIDC).
 * 3. Local file for development only.
 * Writes are version-checked with retry so concurrent updates do not clobber.
 */

declare global {
  var vireliaPool: Pool | undefined;
  var vireliaMemory: State | undefined;
}

const BLOB_PATH = "state/virelia-capital.json";
const TABLE = "virelia_state";

export function storageKind(): "postgres" | "blob" | "local" | "none" {
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) return "postgres";
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return "blob";
  if (process.env.NODE_ENV !== "production") return "local";
  return "none";
}
export const STORAGE_SETUP_MESSAGE =
  "Storage is not connected yet. Connect Postgres or a private Vercel Blob store to this project, redeploy, then continue.";

function pool(): Pool {
  if (!global.vireliaPool) {
    const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
    let connectionString = raw;
    let host = "";
    try {
      const u = new URL(raw);
      host = u.hostname;
      for (const k of ["sslmode", "sslcert", "sslkey", "sslrootcert", "uselibpqcompat"]) u.searchParams.delete(k);
      connectionString = u.toString();
    } catch { /* keep raw */ }
    const local = host === "localhost" || host === "127.0.0.1";
    global.vireliaPool = new Pool({
      connectionString, max: 5, connectionTimeoutMillis: 10000,
      ...(local ? {} : { ssl: { rejectUnauthorized: false } }),
    });
  }
  return global.vireliaPool;
}

async function pgLoad(): Promise<State> {
  const p = pool();
  await p.query(`CREATE TABLE IF NOT EXISTS ${TABLE} (id int PRIMARY KEY, version bigint NOT NULL, data jsonb NOT NULL)`);
  const res = await p.query(`SELECT data FROM ${TABLE} WHERE id = 1`);
  if (!res.rows.length) {
    const seed = seedState();
    await p.query(`INSERT INTO ${TABLE} (id, version, data) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING`,
      [seed._version, JSON.stringify(seed)]);
    return seed;
  }
  return normalizeState(res.rows[0].data);
}
async function pgSave(state: State, expectedVersion: number): Promise<boolean> {
  const res = await pool().query(
    `UPDATE ${TABLE} SET version = $1, data = $2 WHERE id = 1 AND version = $3`,
    [state._version, JSON.stringify(state), expectedVersion]);
  return (res.rowCount ?? 0) > 0;
}

async function blobRead(): Promise<State | null> {
  const result = await get(BLOB_PATH, { access: "private", useCache: false });
  if (!result) return null;
  if (result.statusCode !== 200) throw new Error("Platform storage could not be read. Please try again.");
  const text = await new Response(result.stream).text();
  return normalizeState(JSON.parse(text));
}
async function blobLoad(): Promise<State> {
  const existing = await blobRead();
  if (existing) return existing;
  const seed = seedState();
  try {
    await put(BLOB_PATH, JSON.stringify(seed), {
      access: "private", addRandomSuffix: false, allowOverwrite: false,
      contentType: "application/json", cacheControlMaxAge: 0,
    });
    return seed;
  } catch {
    // A concurrent first request may have created the state file first.
    const created = await blobRead();
    if (created) return created;
    throw new Error("Platform storage could not be initialised. Please try again.");
  }
}
async function blobSave(state: State): Promise<void> {
  await put(BLOB_PATH, JSON.stringify(state), {
    access: "private", addRandomSuffix: false, allowOverwrite: true,
    contentType: "application/json", cacheControlMaxAge: 0,
  });
}

function localFile() { return path.join(process.cwd(), "data", "state.json"); }
function localLoad(): State {
  try { return normalizeState(JSON.parse(fs.readFileSync(localFile(), "utf8"))); }
  catch { return seedState(); }
}
function localSave(state: State) {
  fs.mkdirSync(path.dirname(localFile()), { recursive: true });
  fs.writeFileSync(localFile(), JSON.stringify(state));
}

export async function loadState(): Promise<State> {
  switch (storageKind()) {
    case "postgres": return pgLoad();
    case "blob": return blobLoad();
    case "local": return localLoad();
    default: return global.vireliaMemory ?? seedState(); // read-only public seed until storage connects
  }
}

/** Load, mutate, save with optimistic version retry. Mutator must be re-runnable. */
export async function updateState<T>(mutator: (state: State) => T): Promise<T> {
  const kind = storageKind();
  if (kind === "none") throw new Error(STORAGE_SETUP_MESSAGE);
  for (let attempt = 0; attempt < 6; attempt++) {
    const state = await loadState();
    const expected = state._version;
    const result = mutator(state);
    state._version = expected + 1;
    if (kind === "postgres") {
      if (await pgSave(state, expected)) return result;
      continue; // version moved: reload and re-run
    }
    if (kind === "blob") {
      const fresh = await blobLoad();
      if (fresh._version !== expected && attempt < 5) continue;
      await blobSave(state);
      return result;
    }
    localSave(state);
    return result;
  }
  throw new Error("Too many concurrent updates. Please try again.");
}
