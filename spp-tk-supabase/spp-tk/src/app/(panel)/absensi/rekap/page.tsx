import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { rows } from "@/lib/db";
import { periode, bulanIni } from "@/lib/format";
import Kepala from "@/components/kepala";
import Ikon from "@/components/ikon";

export const metadata = { title: "Rekap absensi" };

export default async function Rekap({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser();
  const kelas = await rows<{ id: number; nama: string }>("SELECT id, nama FROM kelas ORDER BY urutan");
  const fk = Number(sp.kelas || 0) || kelas[0]?.id || 0;
  const bln = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.bulan || "") ? sp.bulan : bulanIni();
  const data = await rows<{ id: number; nama: string; hadir: number; izin: number; sakit: number; alpa: number }>(
    `SELECT s.id, s.nama,
            COUNT(*) FILTER (WHERE a.status = 'hadir') hadir, COUNT(*) FILTER (WHERE a.status = 'izin') izin,
            COUNT(*) FILTER (WHERE a.status = 'sakit') sakit, COUNT(*) FILTER (WHERE a.status = 'alpa') alpa
     FROM siswa s LEFT JOIN absensi a ON a.siswa_id = s.id AND to_char(a.tanggal, 'YYYY-MM') = ?
     WHERE s.kelas_id = ? AND s.status = 'aktif' GROUP BY s.id ORDER BY s.nama`, [bln, fk]);
  return (
    <>
      <Kepala judul="Rekap absensi" sub={periode(bln)}>
        <Link className="btn terang" href={`/absensi?kelas=${fk}`}><Ikon n="kiri" /> Absensi</Link>
      </Kepala>
      <div className="tab-nav">{kelas.map((k) => <Link key={k.id} href={`/absensi/rekap?kelas=${k.id}&bulan=${bln}`} className={fk === k.id ? "aktif" : ""}>{k.nama}</Link>)}</div>
      <form className="filter" style={{ marginBottom: 16 }}>
        <input type="hidden" name="kelas" value={fk} />
        <input key={bln} className="input" type="month" name="bulan" defaultValue={bln} aria-label="Bulan" />
        <button className="btn terang kecil">Tampilkan</button>
      </form>
      <div className="kartu rata">
        {data.length ? (
          <div className="tabel-wrap">
            <table className="tabel">
              <thead><tr><th>Siswa</th><th className="kanan">Hadir</th><th className="kanan">Izin</th><th className="kanan">Sakit</th><th className="kanan">Alpa</th></tr></thead>
              <tbody>{data.map((d) => (
                <tr key={d.id}><td><b>{d.nama}</b></td><td className="kanan">{d.hadir}</td><td className="kanan">{d.izin}</td><td className="kanan">{d.sakit}</td><td className="kanan">{d.alpa}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="kosong">Belum ada siswa aktif di kelas ini.</div>}
      </div>
    </>
  );
}
