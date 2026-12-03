import React from 'react';
import { PhotoPhaseLayout } from './PhotoPhaseLayout';

export const PhaseCleaning: React.FC = () => (
  <PhotoPhaseLayout
    phaseKey="cleaning"
    badgeText="Tahap II.III"
    badgeClass="text-emerald-700 bg-emerald-50 border-emerald-200"
    heading="II.III. PEMBERSIHAN"
    subtitle="Dokumentasi proses pembersihan modul surya, pengecekan temperatur termal (pra & pasca cuci), dan kondisi modul."
    hideLabel="II.III. Pembersihan"
    realizationDateIndex={1}
    realizationBadge="Tahap II.III"
    realizationNote="Jadwal pelaksanaan pembersihan panel surya dan thermal inspection"
    phaseDateBarTitle="Tahap II.III"
    gridHeading="Foto Dokumentasi Pembersihan Panel Surya"
    searchPlaceholder="Cari foto pembersihan..."
    addCaption="Foto Dokumentasi Pembersihan Panel Surya"
    bottomButtonLabel="+ Tambah Foto Dokumentasi Pembersihan"
  />
);
