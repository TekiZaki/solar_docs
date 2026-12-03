import React from 'react';
import { MeasurementInfoGuide } from '../common/MeasurementInfoGuide';
import { MeasurementTable } from '../common/MeasurementTable';
import { PhotoPhaseLayout } from './PhotoPhaseLayout';

export const PhasePreMeasure: React.FC = () => (
  <PhotoPhaseLayout
    phaseKey="pre_measure"
    badgeText="Tahap II.II"
    badgeClass="text-amber-700 bg-amber-50 border-amber-200"
    heading="II.II. PENGUKURAN PRA PEMBERSIHAN"
    subtitle="Pengukuran parameter kelistrikan DC, AC, dan grounding saat kondisi panel kotor sebelum dicuci."
    hideLabel="II.II. Pengukuran Pra Pembersihan"
    realizationDateIndex={0}
    realizationBadge="Tahap II.I & II.II"
    realizationNote="Tersinkron otomatis dengan tahap Pengecekan Kondisi Instalasi"
    phaseDateBarTitle="Tahap II.II"
    gridHeading="Foto Dokumentasi Pengukuran Pra Pembersihan"
    searchPlaceholder="Cari foto pra pembersihan..."
    addCaption="Foto Dokumentasi Pengukuran Pra Pembersihan"
    bottomButtonLabel="Tambah Foto Dokumentasi Pengukuran Pra Pembersihan"
  >
    <MeasurementInfoGuide />
    <MeasurementTable mode="before" title="Tabel Hasil Pengukuran Pra Pembersihan" />
  </PhotoPhaseLayout>
);
