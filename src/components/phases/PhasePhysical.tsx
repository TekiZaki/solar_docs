import React, { useState } from 'react';
import { useReport } from '../../context/useReport';
import { NON_EDITABLE_CHECKLIST_IDS } from '../../constants/defaultData';
import { PhotoPhaseLayout } from './PhotoPhaseLayout';

const CHECKLIST_FILTERS = [
  { id: 'all', label: 'Semua', prefix: '' },
  { id: 'pv', label: '1. PV', prefix: '1' },
  { id: 'dc', label: '2. DC Box', prefix: '2' },
  { id: 'ac', label: '3. AC Box', prefix: '3' },
  { id: 'inverter', label: '4. Inverter', prefix: '4' },
  { id: 'rms', label: '5. RMS', prefix: '5' },
];

export const PhasePhysical: React.FC = () => {
  const { state, updateChecklistItem } = useReport();
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const activePrefix = CHECKLIST_FILTERS.find((c) => c.id === filterCategory)?.prefix || '';
  const filteredChecklist = activePrefix
    ? state.checklist.filter((item) => item.no.startsWith(activePrefix))
    : state.checklist;

  return (
    <PhotoPhaseLayout
      phaseKey="physical"
      badgeText="Tahap II.I"
      badgeClass="text-sky-700 bg-sky-50 border-sky-200"
      heading="II.I. PENGECEKAN KONDISI INSTALASI"
      subtitle="Inspeksi visual komponen utama PLTS saat tiba di lokasi sebelum pekerjaan pembersihan."
      hideLabel="II.I. Pengecekan Kondisi Instalasi"
      realizationDateIndex={0}
      realizationBadge="Tahap II.I & II.II"
      realizationNote="Tersinkron otomatis dengan tahap Pengukuran Pra Pembersihan"
      phaseDateBarTitle="Tahap II.I"
      gridHeading="Foto Dokumentasi Kondisi Instalasi"
      searchPlaceholder="Cari foto instalasi..."
      addCaption="Foto Dokumentasi Kondisi Instalasi"
      bottomButtonLabel="+ Tambah Foto Dokumentasi Kondisi Instalasi"
    >
      <div className="bg-white border border-black rounded-lg p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tabel Hasil Pengecekan Kondisi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Kolom ITEM terkunci. Kategori header tidak memiliki input deskripsi & keterangan, baris komponen dapat disesuaikan.
            </p>
          </div>

          <div className="flex flex-wrap gap-1 text-xs">
            {CHECKLIST_FILTERS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategory(cat.id)}
                className={`px-2.5 py-1 rounded font-medium transition ${
                  filterCategory === cat.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-16">NO</th>
                <th className="py-2.5 px-3 w-48">ITEM (TERKUNCI)</th>
                <th className="py-2.5 px-3">DESKRIPSI</th>
                <th className="py-2.5 px-3">KETERANGAN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredChecklist.map((row) => {
                const isNonEditable = NON_EDITABLE_CHECKLIST_IDS.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={
                      isNonEditable
                        ? 'bg-slate-100/75 border-y border-slate-200 font-semibold'
                        : 'hover:bg-slate-50/60 transition'
                    }
                  >
                    <td
                      className={`py-2 px-3 font-mono ${
                        isNonEditable ? 'font-bold text-slate-900' : 'text-slate-500 font-medium'
                      }`}
                    >
                      {row.no}
                    </td>
                    <td
                      className={`py-2 px-3 ${
                        isNonEditable ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                      }`}
                    >
                      {row.item}
                    </td>
                    <td className="py-1.5 px-3">
                      {isNonEditable ? (
                        <span className="text-slate-300 font-mono select-none px-2">—</span>
                      ) : (
                        <input
                          type="text"
                          value={row.deskripsi}
                          onChange={(e) =>
                            updateChecklistItem(row.id, { deskripsi: e.target.value })
                          }
                          className="w-full text-xs px-2 py-1 rounded border border-gray-400 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      )}
                    </td>
                    <td className="py-1.5 px-3">
                      {isNonEditable ? (
                        <span className="text-slate-300 font-mono select-none px-2">—</span>
                      ) : (
                        <input
                          type="text"
                          value={row.keterangan}
                          onChange={(e) =>
                            updateChecklistItem(row.id, { keterangan: e.target.value })
                          }
                          placeholder="Catatan..."
                          className="w-full text-xs px-2 py-1 rounded border border-gray-400 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </PhotoPhaseLayout>
  );
};
