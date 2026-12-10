// ============================================================
// api.js — Repository pattern untuk Supabase
// Semua query DB di sini. Return { data, error } konsisten.
// ============================================================
import { initSupabase } from './supabase.js';
import { TABLES, COLUMNS } from './config.js';

let _client = null;
function client() {
  if (!_client) _client = initSupabase();
  return _client;
}

// ------------------------------------------------------------
// USERS / PEGAWAI
// ------------------------------------------------------------
const USER_PUBLIC_COLUMNS = [
  COLUMNS.users.id,
  COLUMNS.users.nama,
  COLUMNS.users.role,
  COLUMNS.users.jabatan,
  COLUMNS.users.daerahIrigasi,
  COLUMNS.users.noHp,
  COLUMNS.users.wilayahKorsda,
  COLUMNS.users.kejuron,
  COLUMNS.users.pintuRuas,
  COLUMNS.users.fotoPegawai,
  COLUMNS.users.fotoApps,
  COLUMNS.users.authId,
  COLUMNS.users.aktif,
].join(',');

export async function getPegawaiList() {
  const { data, error } = await client()
    .from(TABLES.users)
    .select(USER_PUBLIC_COLUMNS)
    .order(COLUMNS.users.nama, { ascending: true });
  return { data: data || [], error };
}

export async function getPegawai(idPetugas) {
  const { data, error } = await client()
    .from(TABLES.users)
    .select(USER_PUBLIC_COLUMNS)
    .eq(COLUMNS.users.id, idPetugas)
    .maybeSingle();
  return { data, error };
}

export async function createPegawai(payload) {
  const { data, error } = await client()
    .from(TABLES.users)
    .insert([payload])
    .select()
    .maybeSingle();
  return { data, error };
}

export async function updatePegawai(idPetugas, payload) {
  const { data, error } = await client()
    .from(TABLES.users)
    .update(payload)
    .eq(COLUMNS.users.id, idPetugas)
    .select()
    .maybeSingle();
  return { data, error };
}

export async function deletePegawai(idPetugas) {
  const { error } = await client()
    .from(TABLES.users)
    .delete()
    .eq(COLUMNS.users.id, idPetugas);
  return { error };
}

// ------------------------------------------------------------
// LAPORAN (Lapkin) — melalui VIEW v_laporan_foto
// ------------------------------------------------------------
export async function getLaporanByPetugas(idPetugas) {
  const { data, error } = await client()
    .from('v_laporan_foto')
    .select('*')
    .eq('id_petugas', idPetugas)
    .order('created_at', { ascending: false });
  return { data: data || [], error };
}

export async function createLaporan(payload) {
  const { data, error } = await client()
    .from('laporan')
    .insert([payload])
    .select()
    .maybeSingle();
  return { data, error };
}

// ------------------------------------------------------------
// TUGAS — menggunakan tabel 'tugas' & 'tugas_anggota'
// ------------------------------------------------------------
export async function getTugasAktif(idPetugas) {
  // 1. Ambil tugas yang SAYA berikan (sebagai staf pengamat)
  const { data: tugasDiberikan } = await client()
    .from('tugas')
    .select('id, judul_tugas, status, jenis_tugas')
    .eq('id_pemberi', idPetugas)
    .eq('status', 'pending');

  // 2. Ambil tugas yang SAYA terima (sebagai anggota)
  const { data: tugasDiterima } = await client()
    .from('tugas_anggota')
    .select('id_tugas, tugas!inner(id, judul_tugas, status, jenis_tugas)')
    .eq('id_petugas', idPetugas)
    .eq('tugas.status', 'pending');

  // Gabungkan
  const allTasks = new Map();
  (tugasDiberikan || []).forEach(t => allTasks.set(t.id, t));
  (tugasDiterima || []).forEach(a => {
    if (a.tugas) allTasks.set(a.tugas.id, a.tugas);
  });

  return { data: Array.from(allTasks.values()), error: null };
}

// ------------------------------------------------------------
// DASHBOARD (gabungan laporan + tugas)
// ------------------------------------------------------------
export async function getDashboardData(idPetugas) {
  const [laporanResult, tugasResult] = await Promise.all([
    getLaporanByPetugas(idPetugas),
    getTugasAktif(idPetugas),
  ]);

  if (laporanResult.error) {
    return { reports: [], tugasCount: 0, error: laporanResult.error };
  }

  return {
    reports: laporanResult.data,
    tugasCount: (tugasResult.data || []).length,
    error: null,
  };
}
