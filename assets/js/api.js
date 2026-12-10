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
// LAPORAN
// ------------------------------------------------------------
export async function getLaporanByPetugas(idPetugas) {
  const { data, error } = await client()
    .from('v_laporan_foto') // <-- Baca dari VIEW, bukan tabel 'laporan'
    .select('*')
    .eq('id_petugas', idPetugas)
    .order('created_at', { ascending: false });
  return { data: data || [], error };
}

export async function getLaporanKelompok(idPetugas) {
  const { data, error } = await client()
    .from(TABLES.laporanPeserta)
    .select('id, laporan!inner(*)')
    .eq('id_pegawai', idPetugas);
  return { data: data || [], error };
}

export async function createLaporan(payload) {
  const { data, error } = await client()
    .from(TABLES.laporan)
    .insert([payload])
    .select()
    .maybeSingle();
  return { data, error };
}

// ------------------------------------------------------------
// TUGAS
// ------------------------------------------------------------
export async function getTugasAktif(idPetugas) {
  const { data, error } = await client()
    .from(TABLES.tugasPenerima)
    .select('id')
    .eq('id_penerima', idPetugas)
    .neq('status_pengerjaan', 'selesai');
  return { data: data || [], error };
}

// ------------------------------------------------------------
// DASHBOARD (gabungan laporan sendiri + kelompok)
// ------------------------------------------------------------
export async function getDashboardData(idPetugas) {
  const [ownResult, teamResult, tugasResult] = await Promise.all([
    getLaporanByPetugas(idPetugas),
    getLaporanKelompok(idPetugas),
    getTugasAktif(idPetugas),
  ]);

  // Kalau salah satu error fatal, kembalikan error
  if (ownResult.error) return { reports: [], tugasCount: 0, error: ownResult.error };

  const combinedMap = new Map();
  (ownResult.data || []).forEach(r => combinedMap.set(r.id, r));
  (teamResult.data || []).forEach(p => {
    if (p.laporan) combinedMap.set(p.laporan.id, p.laporan);
  });

  const reports = Array.from(combinedMap.values()).sort((a, b) =>
    new Date(b.created_at || b.tanggal) - new Date(a.created_at || a.tanggal)
  );

  return {
    reports,
    tugasCount: (tugasResult.data || []).length,
    error: null,
  };
}

