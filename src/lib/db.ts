import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";

// Define generic database query response
export interface QueryResult<T = Record<string, any>> {
  rows: T[];
  rowCount: number;
}

let pgPool: Pool | null = null;
let pgliteInstance: PGlite | null = null;
let isInitialized = false;
let initPromise: Promise<void> | null = null;

async function getPglite(): Promise<PGlite> {
  if (!pgliteInstance) {
    const dataDir = path.resolve(process.cwd(), "data", "pgdata");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    pgliteInstance = new PGlite(dataDir);
    await pgliteInstance.waitReady;
  }
  return pgliteInstance;
}

function getPgPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }
  return pgPool;
}

export function isUsingExternalPostgres(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export async function initDatabase(): Promise<void> {
  if (isInitialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const schemaPath = path.resolve(process.cwd(), "src", "lib", "schema.sql");
      if (!fs.existsSync(schemaPath)) {
        throw new Error(`Schema file not found at ${schemaPath}`);
      }
      const schemaSql = fs.readFileSync(schemaPath, "utf-8");

      if (isUsingExternalPostgres()) {
        const pool = getPgPool();
        await pool.query(schemaSql);
      } else {
        const pglite = await getPglite();
        await pglite.exec(schemaSql);
      }

      isInitialized = true;
    } catch (error) {
      console.error("Database initialization error:", error);
      throw error;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function query<T = Record<string, any>>(
  text: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  await initDatabase();

  if (isUsingExternalPostgres()) {
    const pool = getPgPool();
    const result = await pool.query(text, params);
    return {
      rows: result.rows as T[],
      rowCount: result.rowCount || 0,
    };
  } else {
    const pglite = await getPglite();
    // PGlite query takes (sql, params)
    const result = await pglite.query<T>(text, params);
    return {
      rows: result.rows,
      rowCount: result.rows.length,
    };
  }
}

export default {
  query,
  initDatabase,
  isUsingExternalPostgres,
};
