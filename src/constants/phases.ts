import type { MaintenancePhaseKey, PhotoSlot } from '../types/schema';

export const PHASE_SLUGS: Record<MaintenancePhaseKey, string> = {
  physical: 'pengecekan_kondisi',
  pre_measure: 'pengukuran_pra',
  cleaning: 'pembersihan',
  post_measure: 'pengukuran_pasca',
  analysis: 'analisa_performa',
  damage_rec: 'kesimpulan_rekomendasi',
};

export const SLUG_TO_PHASE: Record<string, MaintenancePhaseKey> = Object.fromEntries(
  Object.entries(PHASE_SLUGS).map(([k, v]) => [v, k as MaintenancePhaseKey])
);

export const PHASE_TITLES: Record<MaintenancePhaseKey, string> = {
  physical: 'II.I. Pengecekan Kondisi Instalasi',
  pre_measure: 'II.II. Pengukuran Pra Pembersihan',
  cleaning: 'II.III. Pembersihan',
  post_measure: 'II.IV. Pengukuran Pasca Pembersihan',
  analysis: 'III. Analisa Performa',
  damage_rec: 'IV. Kesimpulan & Rekomendasi',
};

export const PHOTO_PHASE_OPTIONS: Array<{ key: PhotoSlot['phaseKey']; label: string }> = [
  { key: 'general', label: 'I. Informasi Umum (Cover)' },
  { key: 'physical', label: 'II.I. Pengecekan Kondisi Instalasi' },
  { key: 'pre_measure', label: 'II.II. Pengukuran Pra Pembersihan' },
  { key: 'cleaning', label: 'II.III. Pembersihan Panel Surya' },
  { key: 'post_measure', label: 'II.IV. Pengukuran Pasca Pembersihan' },
];

export function getPhaseTitle(phase: MaintenancePhaseKey): string {
  return PHASE_TITLES[phase];
}

export function getPhasePhotoStats(
  photoSlots: Record<string, PhotoSlot>,
  phaseKey: PhotoSlot['phaseKey']
): { uploaded: number; total: number } {
  let total = 0;
  let uploaded = 0;
  for (const s of Object.values(photoSlots)) {
    if (s.phaseKey === phaseKey) {
      total += 1;
      if (s.isUploaded) uploaded += 1;
    }
  }
  return { uploaded, total };
}
