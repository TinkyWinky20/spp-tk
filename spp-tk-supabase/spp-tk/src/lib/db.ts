import { Pool, types, type PoolClient } from "pg";

// Samakan bentuk data dengan yang dipakai aplikasi: tanggal = string, COUNT/SUM = number
types.setTypeParser(1082, (v) => v); // DATE
types.setTypeParser(1114, (v) => v); // TIMESTAMP
types.setTypeParser(20, Number); // BIGINT (hasil COUNT / SUM)
types.setTypeParser(1700, Number); // NUMERIC

// Satu pool untuk seluruh aplikasi (disimpan di globalThis agar tidak dobel saat hot reload)
const g = globalThis as unknown as { __pool?: Pool };

export function pool(): Pool {
  if (!g.__pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL belum diisi (connection string Supabase).");
    const lokal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    g.__pool = new Pool({ connectionString: url, max: 5, ssl: lokal ? false : { rejectUnauthorized: false } });
  }
  return g.__pool;
}

type Param = string | number | null | boolean;
type Db = Pool | PoolClient;

// NOW() mengikuti zona waktu sekolah (default WIB). Aman dipakai lewat pooler Supabase.
function siapkan(sql: string): string {
  const tz = process.env.DB_TIMEZONE || "+07:00";
  if (!/^[+-]\d{2}:\d{2}$/.test(tz)) throw new Error("DB_TIMEZONE harus berformat +07:00");
  let n = 0;
  return sql.replace(/NOW\(\)/g, `(now() AT TIME ZONE INTERVAL '${tz}')::timestamp(0)`).replace(/\?/g, () => `$${++n}`);
}

export async function rows<T = Record<string, any>>(sql: string, params: Param[] = [], db: Db = pool()): Promise<T[]> {
  return (await db.query(siapkan(sql), params)).rows as T[];
}

export async function row<T = Record<string, any>>(sql: string, params: Param[] = [], db: Db = pool()): Promise<T | null> {
  return (await rows<T>(sql, params, db))[0] ?? null;
}

export async function val<T = number>(sql: string, params: Param[] = [], db: Db = pool()): Promise<T> {
  const r = await row<Record<string, T>>(sql, params, db);
  return (r ? Object.values(r)[0] : null) as T;
}

/** insertId hanya terisi bila query memakai RETURNING id. */
export async function exec(sql: string, params: Param[] = [], db: Db = pool()): Promise<{ affectedRows: number; insertId: number }> {
  const r = await db.query(siapkan(sql), params);
  return { affectedRows: r.rowCount ?? 0, insertId: Number(r.rows[0]?.id ?? 0) };
}

/** Jalankan beberapa query dalam satu transaksi; rollback otomatis bila ada error. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const hasil = await fn(c);
    await c.query("COMMIT");
    return hasil;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
