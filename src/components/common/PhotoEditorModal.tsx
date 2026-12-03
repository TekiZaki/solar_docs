// ---
// Summary:
// - Purpose: Simple image editor modal for PhotoCard (brightness, contrast, 90-deg/free-drag rotate, and free-form crop)
// - Role: Interactive image editing modal component
// - Depends on: src/lib/imageUtils.ts
// - Key Responsibilities: Load slot image, apply non-destructive preview transforms/filters, render JPEG on white background, and emit 3:4 + raw data URLs on save
// ---

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cropOrFitTo34, loadImage } from '../../lib/imageUtils';

interface PhotoEditorModalProps {
  isOpen: boolean;
  imageSrc: string;
  slotLabel: string;
  isFitted: boolean;
  onClose: () => void;
  onSave: (rendered34DataUrl: string, editedRawDataUrl: string) => Promise<void>;
}

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PreviewBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface RotateDragState {
  cx: number;
  cy: number;
  startX: number;
  startY: number;
  lastAngle: number;
  accumulatedDeg: number;
  baseRotation: number;
  currentAngle: number;
  moved: boolean;
}

const MAX_SAVE_DIMENSION = 1200;

function getRotatedDimensions(
  img: HTMLImageElement | null,
  rotationDeg: number
): { width: number; height: number } {
  if (!img) return { width: 0, height: 0 };
  const angle = ((rotationDeg % 360) + 360) % 360;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (angle % 90 === 0) {
    const swap = angle === 90 || angle === 270;
    return { width: swap ? h : w, height: swap ? w : h };
  }
  const rad = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: Math.ceil(w * cos + h * sin),
    height: Math.ceil(w * sin + h * cos),
  };
}

function renderImageToCanvas(
  img: HTMLImageElement,
  rotationDeg: number,
  brightness: number,
  contrast: number,
  maxDimension?: number
): HTMLCanvasElement {
  const angle = ((rotationDeg % 360) + 360) % 360;
  const rad = (angle * Math.PI) / 180;
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const { width: outW, height: outH } = getRotatedDimensions(img, angle);

  let scale = 1;
  if (maxDimension && Math.max(outW, outH) > maxDimension) {
    scale = maxDimension / Math.max(outW, outH);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(outW * scale));
  canvas.height = Math.max(1, Math.round(outH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  // Paint white base first with filter=none so dimmed brightness never tints letterbox/rotation corners gray
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -srcW / 2, -srcH / 2);
  ctx.restore();

  return canvas;
}

const StepArrowIcon: React.FC<{ direction: 'left' | 'right' }> = ({ direction }) => (
  <svg
    viewBox="-5 0 25 25"
    aria-hidden="true"
    className={`w-3 h-3 ${direction === 'right' ? '-scale-x-100' : ''}`}
  >
    <path
      d="M11.546.57.698 10.994l-.09.08c-.363.35-.576.813-.608 1.364l.002.185c.03.49.243.954.664 1.354l-.005-.008 10.885 10.462a2.06 2.06 0 0 0 2.845 0 1.964 1.964 0 0 0 0-2.844l-9.403-9.03 9.403-9.144a1.964 1.964 0 0 0 0-2.844 2.06 2.06 0 0 0-2.845 0"
      fill="#1c1c1f"
    />
  </svg>
);

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  isOpen,
  imageSrc,
  slotLabel,
  isFitted,
  onClose,
  onSave,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewRef = useRef<HTMLImageElement>(null);
  const cropOverlayRef = useRef<HTMLDivElement>(null);
  const cropRectRef = useRef<HTMLDivElement>(null);

  const rotateDragRef = useRef<RotateDragState | null>(null);
  const cropStartRef = useRef<{ x: number; y: number } | null>(null);
  const previewBoundsRef = useRef<PreviewBounds | null>(null);

  const [baseImg, setBaseImg] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState<number>(0);
  const [dragRotationDisplay, setDragRotationDisplay] = useState<number | null>(null);
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [dragRotateMode, setDragRotateMode] = useState<boolean>(false);
  const [isGrabbing, setIsGrabbing] = useState<boolean>(false);

  const [cropping, setCropping] = useState<boolean>(false);
  const [cropBox, setCropBox] = useState<CropBox | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Open/close native modal dialog
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Load initial image asynchronously on mount
  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    let cancelled = false;

    loadImage(imageSrc)
      .then((img) => {
        if (cancelled) return;
        setBaseImg(img);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg('Gagal memuat gambar untuk diedit.');
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, imageSrc]);

  // Derive rotated preview only when baseImg or committed rotation changes
  const { rotatedSrc, rotateError } = useMemo(() => {
    if (!baseImg) return { rotatedSrc: '', rotateError: '' };
    const angle = ((rotation % 360) + 360) % 360;
    if (angle === 0) {
      return { rotatedSrc: baseImg.src, rotateError: '' };
    }
    try {
      const canvas = renderImageToCanvas(baseImg, angle, 100, 100);
      return { rotatedSrc: canvas.toDataURL('image/jpeg', 0.92), rotateError: '' };
    } catch {
      return { rotatedSrc: '', rotateError: 'Gagal memproses rotasi gambar.' };
    }
  }, [baseImg, rotation]);

  // Shift key snap feedback while drag-rotating
  useEffect(() => {
    const applyDragTransform = (shiftKey: boolean) => {
      const drag = rotateDragRef.current;
      const preview = previewRef.current;
      if (!drag || !drag.moved || !preview) return;
      const raw = drag.baseRotation + drag.accumulatedDeg;
      const snapped = shiftKey ? Math.round(raw / 25) * 25 : Math.round(raw);
      const nextAngle = ((snapped % 360) + 360) % 360;
      drag.currentAngle = nextAngle;
      preview.style.transform = `rotate(${nextAngle - drag.baseRotation}deg)`;
      setDragRotationDisplay(nextAngle);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (rotateDragRef.current?.moved && e.key === 'Shift') {
        applyDragTransform(e.shiftKey);
      }
    };

    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
    };
  }, []);

  const exitCropMode = () => {
    setCropping(false);
    setCropBox(null);
    cropStartRef.current = null;
  };

  const getPreviewBounds = (): PreviewBounds | null => {
    const overlay = cropOverlayRef.current;
    const preview = previewRef.current;
    if (!overlay || !preview) return null;
    const or = overlay.getBoundingClientRect();
    const pr = preview.getBoundingClientRect();
    return {
      left: pr.left - or.left,
      top: pr.top - or.top,
      width: pr.width,
      height: pr.height,
    };
  };

  const handleRotateStep = (delta: number) => {
    exitCropMode();
    setRotation((prev) => (((prev + delta) % 360) + 360) % 360);
  };

  const handleResetRotate = () => {
    exitCropMode();
    setRotation(0);
  };

  const handleToggleDragRotate = () => {
    exitCropMode();
    setDragRotateMode((prev) => !prev);
  };

  const handleEnterCrop = () => {
    if (!baseImg || isLoading) return;
    setDragRotateMode(false);
    setCropping(true);
    requestAnimationFrame(() => {
      const bounds = getPreviewBounds();
      if (bounds && bounds.width > 0 && bounds.height > 0) {
        previewBoundsRef.current = bounds;
        setCropBox({ x: bounds.left, y: bounds.top, w: bounds.width, h: bounds.height });
      }
    });
  };

  const handleApplyCrop = async () => {
    if (!cropping || !baseImg || !cropRectRef.current || !previewRef.current) return;
    const cr = cropRectRef.current.getBoundingClientRect();
    const pr = previewRef.current.getBoundingClientRect();
    if (!pr.width || !pr.height || cr.width < 2 || cr.height < 2) return;

    try {
      const fullCanvas = renderImageToCanvas(baseImg, rotation, brightness, contrast);
      const x = Math.max(0, cr.left - pr.left);
      const y = Math.max(0, cr.top - pr.top);
      const scaleX = fullCanvas.width / pr.width;
      const scaleY = fullCanvas.height / pr.height;

      const sx = Math.min(fullCanvas.width, Math.round(x * scaleX));
      const sy = Math.min(fullCanvas.height, Math.round(y * scaleY));
      const sw = Math.min(fullCanvas.width - sx, Math.round(cr.width * scaleX));
      const sh = Math.min(fullCanvas.height - sy, Math.round(cr.height * scaleY));
      if (sw < 1 || sh < 1) return;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;
      outCtx.fillStyle = '#FFFFFF';
      outCtx.fillRect(0, 0, sw, sh);
      outCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const croppedImg = await loadImage(outCanvas.toDataURL('image/png'));
      setBaseImg(croppedImg);
      setRotation(0);
      setBrightness(100);
      setContrast(100);
      exitCropMode();
    } catch {
      setErrorMsg('Gagal memotong gambar.');
    }
  };

  // Drag-rotate pointer handlers
  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!dragRotateMode || cropping || e.button !== 0 || !baseImg || !previewRef.current) return;
    e.preventDefault();
    const pr = previewRef.current.getBoundingClientRect();
    const cx = pr.left + pr.width / 2;
    const cy = pr.top + pr.height / 2;
    rotateDragRef.current = {
      cx,
      cy,
      startX: e.clientX,
      startY: e.clientY,
      lastAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      accumulatedDeg: 0,
      baseRotation: rotation,
      currentAngle: rotation,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture error
    }
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    const drag = rotateDragRef.current;
    const preview = previewRef.current;
    if (!drag || !preview) return;

    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= 3) {
      drag.moved = true;
      setIsGrabbing(true);
    }
    if (!drag.moved) return;

    const dx = e.clientX - drag.cx;
    const dy = e.clientY - drag.cy;
    if (Math.hypot(dx, dy) >= 6) {
      const curAngle = Math.atan2(dy, dx);
      let d = curAngle - drag.lastAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      drag.lastAngle = curAngle;
      drag.accumulatedDeg += (d * 180) / Math.PI;
    }

    const raw = drag.baseRotation + drag.accumulatedDeg;
    const snapped = e.shiftKey ? Math.round(raw / 25) * 25 : Math.round(raw);
    const nextAngle = ((snapped % 360) + 360) % 360;
    drag.currentAngle = nextAngle;
    preview.style.transform = `rotate(${nextAngle - drag.baseRotation}deg)`;
    setDragRotationDisplay(nextAngle);
  };

  const finishDragRotate = (e: React.PointerEvent<HTMLImageElement>) => {
    const drag = rotateDragRef.current;
    if (!drag) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release error
    }
    if (drag.moved) {
      if (previewRef.current) {
        previewRef.current.style.transform = '';
      }
      setRotation(drag.currentAngle);
    }
    setDragRotationDisplay(null);
    setIsGrabbing(false);
    rotateDragRef.current = null;
  };

  // Crop overlay pointer handlers
  const handleCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropping || e.button !== 0 || !cropOverlayRef.current) return;
    e.preventDefault();
    const bounds = getPreviewBounds();
    if (!bounds) return;
    previewBoundsRef.current = bounds;
    const or = cropOverlayRef.current.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - or.left, bounds.left), bounds.left + bounds.width);
    const y = Math.min(Math.max(e.clientY - or.top, bounds.top), bounds.top + bounds.height);
    cropStartRef.current = { x, y };
    setCropBox({ x, y, w: 0, h: 0 });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture error
    }
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = cropStartRef.current;
    const bounds = previewBoundsRef.current;
    const overlay = cropOverlayRef.current;
    if (!cropping || !start || !bounds || !overlay) return;
    const or = overlay.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - or.left, bounds.left), bounds.left + bounds.width);
    const y = Math.min(Math.max(e.clientY - or.top, bounds.top), bounds.top + bounds.height);
    setCropBox({
      x: Math.min(start.x, x),
      y: Math.min(start.y, y),
      w: Math.abs(x - start.x),
      h: Math.abs(y - start.y),
    });
  };

  const handleCropPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropStartRef.current) return;
    cropStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release error
    }
    if (cropBox && (cropBox.w < 4 || cropBox.h < 4) && previewBoundsRef.current) {
      const b = previewBoundsRef.current;
      setCropBox({ x: b.left, y: b.top, w: b.width, h: b.height });
    }
  };

  const handleSave = async () => {
    if (!baseImg || isSaving || cropping) return;
    try {
      setIsSaving(true);
      setErrorMsg('');
      const finalCanvas = renderImageToCanvas(
        baseImg,
        rotation,
        brightness,
        contrast,
        MAX_SAVE_DIMENSION
      );
      const editedRawDataUrl = finalCanvas.toDataURL('image/jpeg', 0.9);
      const rendered34DataUrl = await cropOrFitTo34(editedRawDataUrl, {
        isFitted,
        panX: 0,
        panY: 0,
      });
      await onSave(rendered34DataUrl, editedRawDataUrl);
      dialogRef.current?.close();
    } catch {
      setErrorMsg('Gagal menyimpan hasil edit foto.');
    } finally {
      setIsSaving(false);
    }
  };

  const activeRotation = dragRotationDisplay ?? rotation;
  const dims = getRotatedDimensions(baseImg, activeRotation);
  const hasAdjChanges = brightness !== 100 || contrast !== 100;
  const stepAdjust = (target: 'brightness' | 'contrast', delta: number) => {
    if (target === 'brightness') {
      setBrightness((v) => Math.min(200, Math.max(0, v + delta)));
    } else {
      setContrast((v) => Math.min(200, Math.max(0, v + delta)));
    }
  };

  const hintText = cropping
    ? 'Seret area pada foto untuk menentukan bidang potong.'
    : dragRotateMode
      ? 'Seret foto untuk memutar bebas. Tahan Shift untuk kelipatan 25°.'
      : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'closerequest' } as Record<string, string>)}
      onCancel={(e) => {
        if (isSaving) e.preventDefault();
      }}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (!isSaving) onClose();
      }}
      className="photo-editor-dialog m-auto w-[min(94vw,48rem)] h-[min(92dvh,48rem)] max-w-[94vw] max-h-[92dvh] rounded-lg border border-slate-200 bg-white p-0 text-slate-900 shadow-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <h1 id={titleId} className="text-sm font-semibold text-slate-900 leading-tight">
            Edit Foto
          </h1>
          <p className="text-xs text-slate-500 truncate mt-0.5">{slotLabel}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {dims.width > 0 && (
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              {dims.width} × {dims.height} px • {activeRotation}°
            </span>
          )}
          <button
            type="button"
            autoFocus
            disabled={isSaving}
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup editor"
            className="w-7 h-7 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition disabled:opacity-45"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Image Workspace Stage */}
      <div className="relative flex-1 min-h-0 w-full bg-neutral-100 overflow-hidden select-none">
        <div className="absolute inset-4 flex items-center justify-center">
          {isLoading ? (
            <span className="text-xs text-slate-500">Memuat gambar...</span>
          ) : rotatedSrc ? (
            <img
              ref={previewRef}
              src={rotatedSrc}
              alt={slotLabel}
              draggable={false}
              onPointerDown={handlePreviewPointerDown}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={finishDragRotate}
              onPointerCancel={finishDragRotate}
              style={{
                filter: `brightness(${brightness}%) contrast(${contrast}%)`,
              }}
              className={`min-h-0 min-w-0 max-h-full max-w-full w-auto h-auto object-contain rounded border border-slate-200 bg-white touch-none ${
                dragRotateMode && !cropping
                  ? isGrabbing
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-default'
              }`}
            />
          ) : null}
        </div>

        {cropping && (
          <div
            ref={cropOverlayRef}
            onPointerDown={handleCropPointerDown}
            onPointerMove={handleCropPointerMove}
            onPointerUp={handleCropPointerUp}
            onPointerCancel={handleCropPointerUp}
            className="absolute inset-0 z-10 cursor-crosshair overflow-hidden touch-none select-none"
          >
            {cropBox && (
              <div
                ref={cropRectRef}
                style={{
                  left: `${cropBox.x}px`,
                  top: `${cropBox.y}px`,
                  width: `${cropBox.w}px`,
                  height: `${cropBox.h}px`,
                  boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.45)',
                }}
                className="absolute border-2 border-sky-500 pointer-events-none"
              />
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-4 py-3 border-t border-slate-200 bg-white space-y-3 shrink-0">
        {/* Brightness & Contrast Sliders */}
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs text-slate-700">
          <div className="flex items-center gap-2 flex-1 min-w-[210px]">
            <label htmlFor="photo-edit-brightness" className="font-medium w-16 shrink-0">
              Kecerahan
            </label>
            <button
              type="button"
              disabled={isLoading || isSaving}
              onClick={() => stepAdjust('brightness', -5)}
              aria-label="Kurangi kecerahan"
              className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 disabled:opacity-45"
            >
              <StepArrowIcon direction="left" />
            </button>
            <input
              id="photo-edit-brightness"
              type="range"
              min={0}
              max={200}
              value={brightness}
              disabled={isLoading || isSaving}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="editor-range flex-1 min-w-[80px] cursor-pointer"
            />
            <button
              type="button"
              disabled={isLoading || isSaving}
              onClick={() => stepAdjust('brightness', 5)}
              aria-label="Tambah kecerahan"
              className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 disabled:opacity-45"
            >
              <StepArrowIcon direction="right" />
            </button>
            <span className="w-10 text-right font-mono tabular-nums text-slate-800 shrink-0">
              {brightness}%
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[210px]">
            <label htmlFor="photo-edit-contrast" className="font-medium w-16 shrink-0">
              Kontras
            </label>
            <button
              type="button"
              disabled={isLoading || isSaving}
              onClick={() => stepAdjust('contrast', -5)}
              aria-label="Kurangi kontras"
              className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 disabled:opacity-45"
            >
              <StepArrowIcon direction="left" />
            </button>
            <input
              id="photo-edit-contrast"
              type="range"
              min={0}
              max={200}
              value={contrast}
              disabled={isLoading || isSaving}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="editor-range flex-1 min-w-[80px] cursor-pointer"
            />
            <button
              type="button"
              disabled={isLoading || isSaving}
              onClick={() => stepAdjust('contrast', 5)}
              aria-label="Tambah kontras"
              className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 disabled:opacity-45"
            >
              <StepArrowIcon direction="right" />
            </button>
            <span className="w-10 text-right font-mono tabular-nums text-slate-800 shrink-0">
              {contrast}%
            </span>
          </div>

          <button
            type="button"
            disabled={!hasAdjChanges || isLoading || isSaving}
            onClick={() => {
              setBrightness(100);
              setContrast(100);
            }}
            className="text-xs px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            Reset Warna
          </button>
        </div>

        {/* Rotate & Crop Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isLoading || isSaving}
            onClick={() => handleRotateStep(-90)}
            className="text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-medium transition disabled:opacity-45"
          >
            Putar Kiri
          </button>
          <button
            type="button"
            disabled={isLoading || isSaving}
            onClick={() => handleRotateStep(90)}
            className="text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-medium transition disabled:opacity-45"
          >
            Putar Kanan
          </button>
          <button
            type="button"
            disabled={isLoading || isSaving}
            aria-pressed={dragRotateMode}
            onClick={handleToggleDragRotate}
            className={`text-xs px-2.5 py-1.5 rounded border font-medium transition disabled:opacity-45 ${
              dragRotateMode
                ? 'bg-sky-600 border-sky-600 text-white'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
            }`}
          >
            Putar Bebas
          </button>
          <button
            type="button"
            disabled={rotation === 0 || isLoading || isSaving}
            onClick={handleResetRotate}
            className="text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Reset Putar
          </button>

          <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

          {!cropping ? (
            <button
              type="button"
              disabled={isLoading || isSaving}
              onClick={handleEnterCrop}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-medium transition disabled:opacity-45"
            >
              Potong
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleApplyCrop}
                className="text-xs px-2.5 py-1.5 rounded border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition disabled:opacity-45"
              >
                Terapkan Potong
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={exitCropMode}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition disabled:opacity-45"
              >
                Batal Potong
              </button>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
        <p className="text-xs text-slate-600 min-h-[1rem]">
          {errorMsg || rotateError ? (
            <span className="text-rose-600 font-medium">{errorMsg || rotateError}</span>
          ) : (
            hintText
          )}
        </p>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => dialogRef.current?.close()}
            className="text-xs px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium transition disabled:opacity-45"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!baseImg || isLoading || isSaving || cropping}
            onClick={handleSave}
            className="text-xs px-4 py-1.5 rounded border border-slate-900 bg-slate-900 hover:bg-slate-800 text-white font-medium transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
