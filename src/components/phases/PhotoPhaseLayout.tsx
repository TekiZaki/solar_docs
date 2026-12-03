import React, { useState } from 'react';
import type { PhotoSlot } from '../../types/schema';
import { useReport } from '../../context/useReport';
import { PhotoCard } from '../common/PhotoCard';
import { RealizationDateCard } from '../common/RealizationDateCard';
import { PhaseDateBar } from '../common/PhaseDateBar';
import { PhaseHideBanner, PhaseHideToggleButton } from '../common/PhaseHideBanner';
import { SearchInput } from '../common/SearchInput';

interface PhotoPhaseLayoutProps {
  phaseKey: Exclude<PhotoSlot['phaseKey'], 'general'>;
  badgeText: string;
  badgeClass: string;
  heading: string;
  subtitle: string;
  hideLabel: string;
  realizationDateIndex: number;
  realizationBadge: string;
  realizationNote: string;
  phaseDateBarTitle: string;
  gridHeading: string;
  searchPlaceholder: string;
  addCaption: string;
  bottomButtonLabel: string;
  children?: React.ReactNode;
}

export const PhotoPhaseLayout: React.FC<PhotoPhaseLayoutProps> = ({
  phaseKey,
  badgeText,
  badgeClass,
  heading,
  subtitle,
  hideLabel,
  realizationDateIndex,
  realizationBadge,
  realizationNote,
  phaseDateBarTitle,
  gridHeading,
  searchPlaceholder,
  addCaption,
  bottomButtonLabel,
  children,
}) => {
  const { state, updateRealizationDate, addPhotoSlot } = useReport();
  const [photoSearchQuery, setPhotoSearchQuery] = useState('');

  const phaseSlots = Object.values(state.photoSlots).filter((s) => s.phaseKey === phaseKey);
  const uploadedCount = phaseSlots.filter((s) => s.isUploaded).length;

  const filteredSlots = phaseSlots.filter((slot, idx) => {
    const q = photoSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (slot.caption || '').toLowerCase().includes(q) ||
      (slot.defaultCaption || '').toLowerCase().includes(q) ||
      (slot.mediaTarget || '').toLowerCase().includes(q) ||
      (slot.date || '').toLowerCase().includes(q) ||
      String(idx + 1) === q
    );
  });

  const relDate = state.realizationDates[realizationDateIndex];

  return (
    <div className="space-y-6 text-left">
      <div className="border-b border-black pb-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <div className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded border mb-1 ${badgeClass}`}>
            {badgeText}
          </div>
          <h2 className="text-xl font-semibold text-slate-900">{heading}</h2>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>
        <PhaseHideToggleButton phaseKey={phaseKey} phaseLabel={hideLabel} />
      </div>

      <PhaseHideBanner phaseKey={phaseKey} phaseLabel={hideLabel} />

      {relDate && (
        <RealizationDateCard
          data={relDate}
          index={realizationDateIndex}
          onUpdate={updateRealizationDate}
          badgeLabel={realizationBadge}
          note={realizationNote}
        />
      )}

      <PhaseDateBar phaseKey={phaseKey} phaseTitle={phaseDateBarTitle} />

      <div className="space-y-3">
        <div className="top-14 sm:top-16 z-20 shadow-md flex flex-col sm:flex-row sm:items-center justify-between bg-gray-600 px-3 py-2 sm:px-4 sm:py-3 rounded gap-2 sm:gap-3">
          <h3 className="hidden sm:block truncate text-xs sm:text-sm font-semibold text-white">
            {gridHeading} ({uploadedCount}/{phaseSlots.length} terisi)
          </h3>

          <div className="flex items-center gap-2 flex-1 sm:max-w-sm sm:mx-2">
            <SearchInput
              value={photoSearchQuery}
              onChange={setPhotoSearchQuery}
              placeholder={searchPlaceholder}
            />
          </div>

          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => addPhotoSlot(phaseKey, addCaption, 'START')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-lg transition flex items-center gap-1"
              title="Sisipkan foto baru di awal daftar"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              <span>Di Awal</span>
            </button>
            <button
              type="button"
              onClick={() => addPhotoSlot(phaseKey, addCaption)}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              Tambah Foto
            </button>
          </div>
        </div>

        {filteredSlots.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredSlots.map((slot) => {
              const originalIndex = phaseSlots.findIndex((s) => s.id === slot.id);
              return (
                <PhotoCard
                  key={slot.id}
                  slot={slot}
                  indexNumber={originalIndex >= 0 ? originalIndex + 1 : undefined}
                />
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-white rounded-lg border border-slate-200 text-xs text-slate-500">
            Tidak ada foto yang cocok dengan pencarian &quot;{photoSearchQuery}&quot;
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={() => addPhotoSlot(phaseKey, addCaption)}
            className="w-full text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-dashed border-slate-300 hover:border-slate-800 py-2.5 rounded-lg transition flex items-center justify-center gap-2 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {bottomButtonLabel}
          </button>
        </div>
      </div>

      {children}
    </div>
  );
};
