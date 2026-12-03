// ---
// Summary:
// - Purpose: Custom dropdown component for selecting project report files with clean two-row layout
// - Role: UI Select Component
// - Depends on: src/context/reportContextInstance.ts
// - Key Responsibilities: Display file name on top row and secondary metadata on bottom row
// ---

import React, { useState, useRef, useEffect } from 'react';
import type { ReportSummary } from '../../context/reportContextInstance';
import { SearchInput } from './SearchInput';

interface ProjectFileSelectProps {
  reports: ReportSummary[];
  selectedId: string;
  activeReportId?: string;
  onSelect: (id: string) => void;
  onOpen?: () => void;
  disabled?: boolean;
}

export const ProjectFileSelect: React.FC<ProjectFileSelectProps> = ({
  reports,
  selectedId,
  activeReportId,
  onSelect,
  onOpen,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedReport = reports.find((r) => r.id === selectedId);

  useEffect(() => {
    const close = () => {
      setIsOpen(false);
      setSearchQuery('');
    };
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const filteredReports = reports.filter((rep) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const matchId = rep.id.toLowerCase().includes(q);
    const matchLokasi = (rep.lokasi || '').toLowerCase().includes(q);
    const matchName = (rep.name || '').toLowerCase().includes(q);
    return matchId || matchLokasi || matchName;
  });

  const selectedActiveCount = selectedReport?.activeDeviceCount ?? 0;
  const selectedActiveNames = (selectedReport?.activeDevices || [])
    .map((d) => d.deviceName)
    .join(', ');

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) onOpen?.();
            else setSearchQuery('');
            return next;
          });
        }}
        className="w-full h-10 px-3 rounded border border-slate-300 bg-white hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 flex items-center justify-between shadow-sm transition text-left disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <div className="flex flex-col justify-center min-w-0 pr-2">
          <span className="text-xs font-semibold text-slate-900 truncate leading-tight">
            {selectedReport?.name || selectedId || 'Pilih Berkas...'}
          </span>
          <span className="text-[10px] text-slate-500 truncate leading-tight">
            {selectedReport
              ? `${selectedReport.lokasi ? `${selectedReport.lokasi} • ` : ''}${selectedReport.photoCount} foto • ${selectedReport.fileSizeKb} KB${
                  selectedReport.id === activeReportId ? ' • Aktif' : ''
                }${selectedActiveNames ? ` • ${selectedActiveNames}` : ''}`
              : selectedId}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-1">
          {selectedActiveCount > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded leading-none"
              title={`Perangkat aktif (${selectedActiveCount}): ${selectedActiveNames}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{selectedActiveCount}</span>
            </span>
          )}
          <svg
            className={`w-4 h-4 text-slate-500 transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl z-50 overflow-hidden text-xs">
          <div className="p-2 border-b border-slate-200 bg-slate-50">
            <SearchInput
              autoFocus
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari lokasi atau ID berkas..."
            />
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
            {filteredReports.length > 0 ? (
              filteredReports.map((rep) => {
                const isSelected = rep.id === selectedId;
                const isActive = rep.id === activeReportId;
                const activeDevices = rep.activeDevices || [];
                const activeCount = rep.activeDeviceCount ?? activeDevices.length;
                const deviceNamesText = activeDevices.map((d) => d.deviceName).join(', ');
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => {
                      onSelect(rep.id);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 transition flex flex-col justify-center gap-0.5 ${
                      isSelected ? 'bg-slate-100 font-medium' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {rep.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded leading-none"
                            title={`Perangkat aktif (${activeCount}): ${deviceNamesText}`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>{activeCount}</span>
                          </span>
                        )}
                        {isActive && (
                          <span className="text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded leading-none">
                            Sedang Aktif
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-slate-900 font-bold text-xs">✓</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                      {rep.lokasi ? (
                        <>
                          <span className="truncate max-w-[200px]">{rep.lokasi}</span>
                          <span>•</span>
                        </>
                      ) : null}
                      <span>{rep.photoCount} foto</span>
                      <span>•</span>
                      <span>{rep.fileSizeKb} KB</span>
                    </div>
                    {activeDevices.length > 0 && (
                      <div className="text-[10px] text-emerald-800 truncate">
                        Aktif ({activeCount}): {deviceNamesText}
                      </div>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                {searchQuery
                  ? `Tidak ada berkas yang cocok dengan "${searchQuery}"`
                  : 'Tidak ada berkas laporan'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};