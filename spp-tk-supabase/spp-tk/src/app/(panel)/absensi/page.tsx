import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { rows } from "@/lib/db";
import { tgl, hariIni, hari } from "@/lib/format";
import Kepala from "@/components/kepala";
import Pesan from "@/components/pesan";
import Ikon from "@/components/ikon";
import { simpanAbsensi } from "./actions";

export const metadata = { title: "Absensi siswa" };

const PILIHAN = [["hadir", "Hadir"], ["izin", "Izin"], ["sakit", "Sakit"], ["alpa", "Alpa"]];

export default async function Absensi({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const bisaIsi = u.role === "admin" || u.role === "guru";
  const kelas = await rows<{ id: number; nama: string }>("SELECT id, nama FROM kelas ORDER BY urutan");
  const fk = Number(sp.kelas || 0) || kelas[0]?.id || 0;
  const h = hariIni();
  const t = /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal || "") && sp.tanggal <= h && !Number.isNaN(Date.parse(sp.tanggal)) ? sp.tanggal : h;
  const siswa = await rows<{ id: number; nama: string; status: string | null; keterangan: string | null }>(
    `SELECT s.id, s.nama, a.status, a.keterangan FROM siswa s
     LEFT JOIN absensi a ON a.siswa_id = s.id AND a.tanggal = ?::date
     WHERE s.kelas_id = ? AND s.status = 'aktif' ORDER BY s.nama`, [t, fk]);
  const terisi = siswa.some((s) => s.status);
  return (
    <>
      <Kepala judul="Absensi siswa" sub={`${hari(t)}, ${tgl(t, true)} · ${terisi ? "sudah diisi" : "belum disimpan"}`}>
        <Link className="btn terang" href={`/absensi/rekap?kelas=${fk}&bulan=${t.slice(0, 7)}`}><Ikon n="grafik" /> Rekap bulanan</Link>
      </Kepala>
      <Pesan sp={sp} />
      <div className="tab-nav">{kelas.map((k) => <Link key={k.id} href={`/absensi?kelas=${k.id}&tanggal=${t}`} className={fk === k.id ? "aktif" : ""}>{k.nama}</Link>)}</div>
      <form className="filter" style={{ marginBottom: 16 }}>
        <input type="hidden" name="kelas" value={fk} />
        <input key={t} className="input" type="date" name="tanggal" defaultValue={t} max={h} aria-label="Tanggal" />
        <button className="btn terang kecil">Tampilkan</button>
      </form>
      <div className="kartu rata">
        {siswa.length ? (
          <form action={simpanAbsensi} key={`${fk}-${t}`}>
            <input type="hidden" name="kelas" value={fk} />
            <input type="hidden" name="tanggal" value={t} />
            <div className="tabel-wrap">
              <table className="tabel">
                <thead><tr><th>Siswa</th><th>Kehadiran</th><th>Keterangan</th></tr></thead>
                <tbody>
                  {siswa.map((s) => (
                    <tr key={s.id}>
                      <td><b>{s.nama}</b></td>
                      <td>
                        <div className="pilih" role="radiogroup" aria-label={`Kehadiran ${s.nama}`}>
                          {PILIHAN.map(([v, l]) => (
                            <label key={v}><input type="radio" name={`status_${s.id}`} value={v} defaultChecked={(s.status || "hadir") === v} disabled={!bisaIsi} /><span>{l}</span></label>
                          ))}
                        </div>
                      </td>
                      <td><input className="input" name={`ket_${s.id}`} defaultValue={s.keterangan || ""} maxLength={160} disabled={!bisaIsi} style={{ minWidth: 160 }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {bisaIsi && <div style={{ padding: 16 }}><button className="btn blok">Simpan absensi</button></div>}
          </form>
        ) : <div className="kosong">Belum ada siswa aktif di kelas ini.</div>}
      </div>
    </>
  );
}
