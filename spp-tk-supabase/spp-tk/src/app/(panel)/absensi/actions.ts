"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { rows, exec, tx } from "@/lib/db";
import { hariIni, teks } from "@/lib/format";
import { ke, pesanGalat } from "@/lib/aksi";

const STATUS = ["hadir", "izin", "sakit", "alpa"];

export async function simpanAbsensi(fd: FormData) {
  const u = await requireUser("admin", "guru");
  const kelas = Number(fd.get("kelas") || 0);
  const tanggal = String(fd.get("tanggal") || "");
  const balik = `/absensi?kelas=${kelas}&tanggal=${tanggal}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || tanggal > hariIni()) ke("/absensi", { err: "Tanggal tidak valid." });
  let jumlah = 0;
  try {
    await tx(async (c) => {
      const siswa = await rows<{ id: number }>("SELECT id FROM siswa WHERE kelas_id = ? AND status = 'aktif'", [kelas], c);
      for (const { id } of siswa) {
        const status = String(fd.get(`status_${id}`) || "");
        if (!STATUS.includes(status)) continue;
        await exec(
          `INSERT INTO absensi (siswa_id, tanggal, status, keterangan, dicatat_oleh) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (siswa_id, tanggal) DO UPDATE SET status = excluded.status, keterangan = excluded.keterangan, dicatat_oleh = excluded.dicatat_oleh`,
          [id, tanggal, status, teks(fd.get(`ket_${id}`), 160), u.id], c);
        jumlah++;
      }
    });
  } catch (e) {
    ke(balik, { err: pesanGalat(e) });
  }
  revalidatePath("/absensi");
  ke(balik, { ok: `Absensi ${jumlah} siswa disimpan.` });
}
