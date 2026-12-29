// Kirim pengingat otomatis hari ini (butuh aplikasi berjalan + token Fonnte + pengingat otomatis aktif).
import pg from "pg";
import { muatEnv } from "./env.mjs";

muatEnv();
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await c.connect();
const { rows: [s] } = await c.query("SELECT cron_key FROM pengaturan WHERE id = 1");
await c.end();
const url = `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}/api/cron/pengingat?key=${s.cron_key}`;
const r = await fetch(url).catch((e) => ({ json: async () => ({ pesan: "Aplikasi tidak bisa dihubungi: " + e.message }) }));
console.log(JSON.stringify(await r.json(), null, 2));
