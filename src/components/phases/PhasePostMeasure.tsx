import React from 'react';
import { MeasurementInfoGuide } from '../common/MeasurementInfoGuide';
import { MeasurementTable } from '../common/MeasurementTable';
import { PhotoPhaseLayout } from './PhotoPhaseLayout';

export const PhasePostMeasure: React.FC = () => (
  <PhotoPhaseLayout
    phaseKey="post_measure"
    badgeText="Tahap II.IV"
    badgeClass="text-emerald-700 bg-emerald-50 border-emerald-200"
    heading="II.IV. PENGUKURAN PASCA PEMBERSIHAN"
    subtitle="Pengukuran parameter kelistrikan DC, AC, dan grounding setelah seluruh modul PV dibersihkan."
    hideLabel="II.IV. Pengukuran Pasca Pembersihan"
    realizationDateIndex={2}
    realizationBadge="Tahap II.IV"
    realizationNote="Tanggal pelaksanaan pengukuran pasca pencucian modul PV"
    phaseDateBarTitle="Tahap II.IV"
    gridHeading="Foto Dokumentasi Pengukuran Pasca Pembersihan"
    searchPlaceholder="Cari foto pasca pembersihan..."
    addCaption="Foto Dokumentasi Pengukuran Pasca Pembersihan"
    bottomButtonLabel="+ Tambah Foto Dokumentasi Pengukuran Pasca Pembersihan"
  >
    <MeasurementInfoGuide />
    <MeasurementTable
      mode="after"
      title="Tabel Hasil Pengukuran Pasca Pembersihan"
      subtitle="Baris dapat disisipkan di posisi mana pun (+↑ di atas, +↓ di bawah), diedit parameternya, atau dihapus."
    />
  </PhotoPhaseLayout>
);
